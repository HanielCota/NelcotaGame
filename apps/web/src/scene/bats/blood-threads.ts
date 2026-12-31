import { floorHeightAt, type GroundPoint, type MatchEvent } from "@nelcota/game";
import { DynamicDrawUsage, MathUtils, PlaneGeometry } from "three";
import { attribute, cross, mix, positionGeometry, smoothstep, uniform, vec3 } from "three/tsl";
import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { TO_CAMERA } from "../view/camera";
import { BLOOD } from "./blood-paint";

type Fed = Extract<MatchEvent, { kind: "fed" }>;

/** From the wound to her chest, near or far, so all the threads of one blow arrive together. */
export const BLOOD_FLIGHT_SECONDS = 0.45;

/** The end of a thread leaves the wound this much after its point. */
const TAIL_SECONDS = 0.24;
const LASTS = BLOOD_FLIGHT_SECONDS + TAIL_SECONDS;

const MOST_THREADS = 64; // at the same time
const PIECES = 28;

/** Meters from the middle to the border. */
const OPENING_WIDTH = 0.15;
const SMALL_WIDTH = 0.08;

const WOUND_HEIGHT = 1;
const CHEST_HEIGHT = 1.65;

/** How far a thread leaves the straight way, up and to a side. */
const RISE_METERS = 1.1;
const ASIDE_METERS = 0.7;

/** Where the chest of somebody is now. Null when they are not on the screen. */
type FindPerson = (who: string) => GroundPoint | null;

interface Flight {
  who: string;
  /** The places of its threads in the drawing. */
  threads: readonly number[];
  age: number;
  hasArrived: boolean;
}

/** A strip that goes along the way of each thread, always flat to the camera. */
function createStrip(): InstancedBufferGeometry {
  const plane = new PlaneGeometry(1, 2, PIECES, 2).translate(0.5, 0, 0);
  const strip = new InstancedBufferGeometry();

  for (const [name, corners] of Object.entries(plane.attributes)) {
    strip.setAttribute(name, corners);
  }

  strip.setIndex(plane.getIndex());
  strip.instanceCount = MOST_THREADS;

  return strip;
}

/** The card alone moves the threads, from when each one left and from where to where it goes. */
function createThreadPaint(clock: Node<"float">): ReturnType<typeof createGlowPaint> {
  const from = attribute<"vec4">("wound", "vec4"); // WebGPU reserves the word "from"
  const to = attribute<"vec4">("to", "vec4");
  const middle = attribute<"vec3">("middle", "vec3");
  const along = positionGeometry.x; // from its tail to its point
  const side = positionGeometry.y;
  const age = clock.sub(from.w).sub(along.oneMinus().mul(TAIL_SECONDS));
  const share = age.div(BLOOD_FLIGHT_SECONDS).clamp(0, 1);
  const gone = share.mul(share.mul(0.6).add(0.4)); // slow out of the wound, fast into her
  const [first, second] = [mix(from.xyz, middle, gone), mix(middle, to.xyz, gone)];
  const way = second.sub(first).add(vec3(0, 0.0001, 0));
  const aside = cross(way.normalize(), vec3(TO_CAMERA)).normalize();
  const beads = along.mul(17).sub(clock.mul(26)).sin().mul(0.2).add(0.8);
  const round = smoothstep(0, 0.6, along).mul(smoothstep(0.93, 1, along).oneMinus().sqrt());
  const width = to.w.mul(round).mul(beads);
  const edge = side.abs().oneMinus();
  const color = mix(paint(BLOOD.dark), paint(BLOOD.bright), past(edge, 0.3));

  return createGlowPaint({
    positionNode: mix(first, second, gone).add(aside.mul(side).mul(width)),
    colorNode: mix(color, paint(BLOOD.pale), past(edge, 0.62)),
    opacityNode: past(edge, 0),
    depthTest: false, // a boss is wide, and would hide the wound that the blood leaves
  });
}

/** The blood that leaves who was hit and flies to who drinks it, wherever they went. */
export class BloodThreads {
  readonly object: Mesh;
  private readonly clock = uniform(0);
  private readonly from = new InstancedBufferAttribute(new Float32Array(MOST_THREADS * 4), 4);
  private readonly to = new InstancedBufferAttribute(new Float32Array(MOST_THREADS * 4), 4);
  private readonly middle = new InstancedBufferAttribute(new Float32Array(MOST_THREADS * 3), 3);
  private flights: Flight[] = [];
  private next = 0;

  constructor() {
    const strip = createStrip();

    this.from.array.fill(-LASTS); // nobody drinks yet
    this.to.setUsage(DynamicDrawUsage);
    this.middle.setUsage(DynamicDrawUsage);
    strip.setAttribute("wound", this.from);
    strip.setAttribute("to", this.to);
    strip.setAttribute("middle", this.middle);
    this.object = new Mesh(strip, createThreadPaint(this.clock));
    this.object.frustumCulled = false; // the paint decides where each one is
    this.object.renderOrder = DRAW_ORDER.effect;
  }

  fly({ who, isOpening, sources }: Fed): void {
    const width = isOpening ? OPENING_WIDTH : SMALL_WIDTH;
    const threads = sources.slice(0, MOST_THREADS).map((source) => {
      const thread = this.next;
      const { x, z } = source;

      this.next = (this.next + 1) % MOST_THREADS;
      this.from.setXYZW(thread, x, floorHeightAt(source) + WOUND_HEIGHT, z, this.clock.value);
      this.to.setW(thread, width);

      return thread;
    });

    this.from.needsUpdate = true;
    this.flights.push({ who, threads, age: 0, hasArrived: false });
  }

  /** Returns who the blood reached in this picture. */
  show(seconds: number, find: FindPerson): string[] {
    const reached: string[] = [];

    this.clock.value += seconds;

    for (const flight of this.flights) {
      flight.age += seconds;
      this.lead(flight, find(flight.who));

      if (!flight.hasArrived && flight.age >= BLOOD_FLIGHT_SECONDS) {
        flight.hasArrived = true;
        reached.push(flight.who);
      }
    }

    this.flights = this.flights.filter(({ age }) => age < LASTS);
    this.object.visible = this.flights.length > 0;

    return reached;
  }

  /** The ways bend to both sides, so the threads of a crowd do not cover each other. */
  private lead({ threads }: Flight, person: GroundPoint | null): void {
    if (person === null) {
      return;
    }

    const chest = floorHeightAt(person) + CHEST_HEIGHT;

    for (const thread of threads) {
      const [x, y, z] = [this.from.getX(thread), this.from.getY(thread), this.from.getZ(thread)];
      const bend = (MathUtils.seededRandom(thread + 1) * 2 - 1) * ASIDE_METERS;
      const meters = Math.max(Math.hypot(person.x - x, person.z - z), 0.001);

      this.to.setXYZ(thread, person.x, chest, person.z);
      this.middle.setXYZ(
        thread,
        (x + person.x) / 2 - ((person.z - z) / meters) * bend,
        (y + chest) / 2 + RISE_METERS,
        (z + person.z) / 2 + ((person.x - x) / meters) * bend,
      );
    }

    this.to.needsUpdate = true;
    this.middle.needsUpdate = true;
  }
}
