import { floorHeightAt, type GroundPoint, metersBetween } from "@nelcota/game";
import { Group, SphereGeometry, Vector3, Vector4 } from "three";
import {
  cos,
  float,
  hash,
  instanceIndex,
  positionGeometry,
  sin,
  smoothstep,
  uniform,
  uniformArray,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { createToonPaint } from "../drawing/paint/toon";
import { NamedPool } from "../drawing/pool";
import { createSwarm } from "../drawing/swarm";
import { createRingPaint, RING } from "./ripples";
import { WATER_LEVEL_METERS } from "./water-level";

const RINGS = 14;
const RING_SECONDS = 1.5;
const RING_METERS = 0.95;

const SPLASHES = 8;
const DROPS_EACH = 7;
const DROP_SECONDS = 0.55;
const GRAVITY = 9.5;

const METERS_BETWEEN_RINGS = 0.6;
const SECONDS_BETWEEN_RINGS = 0.9; // when somebody only stands there
const RUSH_METERS_PER_SECOND = 7; // faster than a run: a roll or a dash
const FARTHEST_STEP_METERS = 2; // more than this in one frame is a trip to another place
const VIEW_METERS = 12;
const LONG_AGO = -100;

/** What happened on the water: x, z, the moment and the size. The oldest one gives its place. */
type Marks = Vector4[];

/** The rings and the drops that somebody leaves when walking in shallow water. */
export interface Wake {
  object: Group;
  show: (walker: GroundPoint, seconds: number) => void;
}

function createMarks(count: number): Marks {
  return Array.from({ length: count }, () => new Vector4(0, 0, LONG_AGO, 1));
}

function readMark(marks: Marks, index: Node<"uint">): Node<"vec4"> {
  return uniformArray<"vec4">(marks, "vec4").element(index);
}

function createRings(marks: Marks, clock: Node<"float">, middle: Vector3) {
  const mark = readMark(marks, instanceIndex);
  const age = clock.sub(mark.z).div(RING_SECONDS).clamp(0, 1);

  return createSwarm({
    geometry: RING,
    material: createRingPaint({
      middle: mark.xy,
      radius: age.sqrt().mul(RING_METERS).add(0.12).mul(mark.w),
      width: age.oneMinus().mul(0.034).mul(mark.w),
    }),
    count: RINGS,
    middle,
    radius: VIEW_METERS,
  });
}

function createDrops(marks: Marks, clock: Node<"float">, middle: Vector3) {
  const mark = readMark(marks, instanceIndex.div(DROPS_EACH));
  const age = clock.sub(mark.z).clamp(0, DROP_SECONDS);
  const angle = hash(instanceIndex).mul(Math.PI * 2);
  const force = hash(instanceIndex.add(311)).mul(0.6).add(0.6);
  const outward = age.mul(force).mul(mark.w).mul(1.1).add(0.1);
  const height = age
    .mul(force)
    .mul(2.3)
    .mul(mark.w.sqrt())
    .sub(age.mul(age).mul(GRAVITY / 2));
  const size = smoothstep(DROP_SECONDS * 0.5, DROP_SECONDS, age)
    .oneMinus()
    .mul(smoothstep(-0.03, 0.02, height))
    .mul(force)
    .mul(mark.w)
    .mul(0.034);
  const place = vec3(
    mark.x.add(sin(angle).mul(outward)),
    height.add(float(WATER_LEVEL_METERS)),
    mark.y.add(cos(angle).mul(outward)),
  );

  return createSwarm({
    geometry: new SphereGeometry(1, 8, 6),
    material: createToonPaint({
      color: "#dff9f6",
      positionNode: positionGeometry.mul(size).add(place),
    }),
    count: SPLASHES * DROPS_EACH,
    middle,
    radius: VIEW_METERS,
  });
}

/** Remembers where somebody was, and says when their steps move the water. */
export function createWake(): Wake {
  const object = new Group();
  const middle = new Vector3();
  const clock = uniform(0);
  const rings = createMarks(RINGS);
  const splashes = createMarks(SPLASHES);
  let ringCount = 0;
  let splashCount = 0;
  let before: GroundPoint | null = null;
  let wasInWater = false;
  let metersSince = 0;
  let secondsSince = 0;

  function addRing({ x, z }: GroundPoint, size: number): void {
    rings[ringCount % RINGS]?.set(x, z, clock.value, size);
    ringCount += 1;
    metersSince = 0;
    secondsSince = 0;
  }

  function addSplash({ x, z }: GroundPoint, size: number): void {
    splashes[splashCount % SPLASHES]?.set(x, z, clock.value, size);
    splashCount += 1;
  }

  object.add(createRings(rings, clock, middle), createDrops(splashes, clock, middle));

  return {
    object,
    show({ x, z }, seconds) {
      const walker = { x, z };
      const walked = before === null ? 0 : metersBetween(before, walker);
      const meters = walked > FARTHEST_STEP_METERS ? 0 : walked;
      const isInWater = floorHeightAt(walker) < WATER_LEVEL_METERS;
      const isRushing = meters > RUSH_METERS_PER_SECOND * seconds;

      clock.value += seconds;
      metersSince += meters;
      secondsSince += seconds;
      before = walker;
      middle.set(x, WATER_LEVEL_METERS, z);

      const isStep = metersSince > METERS_BETWEEN_RINGS;
      const isEntering = isInWater && !wasInWater;

      wasInWater = isInWater;

      if (!isInWater) {
        return;
      }

      if (isStep || isEntering) {
        const size = isRushing || isEntering ? 1.5 : 1;

        addRing(walker, size);
        addSplash(walker, size);

        return;
      }

      if (secondsSince > SECONDS_BETWEEN_RINGS) {
        addRing(walker, 0.8);
      }
    },
  };
}

/** Somebody who may walk in the water. */
type Walker = GroundPoint & { readonly id: string };

export interface Wakes {
  object: Group;
  show: (walkers: readonly Walker[], seconds: number) => void;
}

/** Everybody moves the water, and not only who plays here. */
export function createWakes(): Wakes {
  const object = new Group();
  const wakes = new NamedPool(object, createWake);

  return {
    object,
    show(walkers, seconds) {
      wakes.show(walkers, (wake, walker) => {
        wake.show(walker, seconds);
      });
    },
  };
}
