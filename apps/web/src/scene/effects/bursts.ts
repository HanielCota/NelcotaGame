import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  MathUtils,
  OctahedronGeometry,
  SphereGeometry,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  attribute,
  cross,
  exp,
  float,
  hash,
  instanceIndex,
  mix,
  normalGeometry,
  positionGeometry,
  rotate,
  smoothstep,
  step,
  uniform,
  vec3,
} from "three/tsl";
import {
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  type Material,
  Mesh,
  type Node,
  type UniformNode,
} from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { createFlatPaint, createToonPaint } from "../drawing/paint/toon";
import { createBlossomPetal, createPetal } from "../drawing/shapes/petal";
import { TO_CAMERA } from "../view/camera";

const MOST_PIECES = 160; // of each shape at the same time

/** They shine over the scenery instead of standing in it. */
const LIGHTS: ReadonlySet<PieceShape> = new Set(["spark", "glint"]);

/** Up in the picture, for flat things that look at the camera. */
const FLAT_UP = new Vector3(0, TO_CAMERA.z, -TO_CAMERA.y);

/** Balls of a small cloud: the middle of each one and its radius. */
const BALLS = [
  [0, 0, 0, 0.72],
  [0.55, 0.08, 0.12, 0.5],
  [-0.5, -0.05, 0.2, 0.54],
  [0.08, 0.42, -0.1, 0.52],
  [-0.12, 0.05, -0.55, 0.46],
  [0.1, -0.1, 0.56, 0.44],
] as const;

export type PieceShape = "puff" | "petal" | "blossom" | "spark" | "shard" | "glint";

/** Some pieces thrown at once from one point. */
export interface Burst {
  shape: PieceShape;
  tones: readonly string[];
  count: number;
  /** Meters per second. */
  speed: number;
  /** How much of the speed goes up, from 0 to 1. */
  rise: number;
  /** Meters. */
  size: number;
  seconds: number;
}

/** Pieces that fly from the place of an event. */
export interface Splash {
  burst: Burst;
  /** Meters above the ground. */
  height: number;
}

export interface BurstPlace {
  x: number;
  y: number;
  z: number;
}

export interface Bursts {
  object: Group;
  throw: (burst: Burst, from: BurstPlace) => void;
  show: (seconds: number) => void;
}

/** What each shape knows about one of its pieces, now. */
interface Flight {
  place: Node<"vec3">;
  speed: Node<"vec3">;
  /** How much of its life is behind. */
  share: Node<"float">;
  size: Node<"float">;
  tone: Node<"vec3">;
}

interface Weight {
  /** How fast the air stops it. */
  brake: number;
  /** Meters per second, each second. */
  fall: number;
}

/** The card alone moves the pieces, from the moment and the speed in which each one was thrown. */
function followFlight(clock: UniformNode<"float", number>, { brake, fall }: Weight): Flight {
  const start = attribute<"vec4">("start", "vec4");
  const push = attribute<"vec4">("push", "vec4");
  const look = attribute<"vec4">("look", "vec4");
  const age = clock.sub(start.w).max(0);
  const share = age.div(push.w);
  const left = exp(age.mul(-brake));
  const isAlive = step(share, 1);

  return {
    place: start.xyz
      .add(push.xyz.mul(left.oneMinus().div(brake)))
      .sub(vec3(0, age.mul(age).mul(fall / 2), 0)),
    speed: push.xyz.mul(left).sub(vec3(0, age.mul(fall), 0)),
    share: share.min(1),
    size: look.w.mul(isAlive),
    tone: look.xyz,
  };
}

const WEIGHTS: Record<PieceShape, Weight> = {
  puff: { brake: 4.2, fall: 0 },
  petal: { brake: 2.6, fall: 2.4 },
  blossom: { brake: 2.6, fall: 2 },
  spark: { brake: 3.4, fall: 9 },
  shard: { brake: 1.8, fall: 15 },
  glint: { brake: 2.8, fall: 0.5 },
};

/** A petal that turns while it falls. The one of a blossom shines, as what comes from a blade does. */
function createPetalPaint({ place, share, size, tone }: Flight, isShining: boolean): Material {
  const chance = hash(float(instanceIndex));
  const swing = share.mul(chance.mul(9).add(4)).add(chance.mul(40));
  const grown = smoothstep(0, 0.1, share).mul(smoothstep(0.7, 1, share).oneMinus());
  const turned = rotate(
    positionGeometry.mul(size.mul(grown)),
    vec3(swing, swing.mul(0.7), swing.mul(1.3)),
  );
  const flutter = vec3(swing.sin(), 0, swing.mul(0.8).cos()).mul(share.mul(0.22));

  const positionNode = turned.add(place).add(flutter);
  const shade = attribute<"vec3">("color", "vec3");

  return isShining
    ? createGlowPaint({
        transparent: false,
        depthWrite: true,
        positionNode,
        colorNode: tone.mul(shade.mul(0.6).add(0.4)),
      })
    : createFlatPaint({ positionNode, colorNode: tone.mul(shade) });
}

const PAINTS: Record<PieceShape, (flight: Flight) => Material> = {
  puff({ place, share, size, tone }) {
    // A puff grows quickly, and then goes away.
    const grown = smoothstep(0, 0.35, share)
      .mul(0.75)
      .add(0.45)
      .mul(smoothstep(0, 0.55, share.oneMinus()));

    return createToonPaint({
      positionNode: positionGeometry.mul(size.mul(grown)).add(place),
      colorNode: tone,
    });
  },
  petal: (flight) => createPetalPaint(flight, false),
  blossom: (flight) => createPetalPaint(flight, true),
  shard({ place, share, size, tone }) {
    const chance = hash(float(instanceIndex));
    const swing = share.mul(chance.mul(14).add(6)).add(chance.mul(40));
    const turn = vec3(swing, swing.mul(0.6), swing.mul(1.4));
    const left = smoothstep(0.65, 1, share).oneMinus();
    const lit = step(0, rotate(normalGeometry, turn).dot(vec3(TO_CAMERA)).sub(0.35));

    return createGlowPaint({
      transparent: false,
      depthWrite: true,
      positionNode: rotate(positionGeometry.mul(size.mul(left)), turn).add(place),
      colorNode: mix(tone.mul(vec3(0.42, 0.68, 0.94)), mix(tone, vec3(1), 0.45), lit),
    });
  },
  glint({ place, share, size, tone }) {
    const chance = hash(float(instanceIndex));

    // Each one twinkles at its own pace, and is gone at the end.
    const twinkle = share.mul(chance.mul(16).add(9)).add(chance.mul(6)).sin().mul(0.35).add(0.65);
    const left = smoothstep(0, 0.08, share).mul(smoothstep(0.5, 1, share).oneMinus());
    const corner = positionGeometry.xy.mul(size.mul(twinkle).mul(left));

    return createGlowPaint({
      positionNode: vec3(FLAT_UP)
        .mul(corner.y)
        .add(vec3(corner.x, 0, 0))
        .add(place),
      colorNode: tone,
    });
  },
  spark({ place, speed, share, size, tone }) {
    const way = speed.normalize();
    const aside = cross(way, vec3(TO_CAMERA)).normalize();
    const length = speed.length().mul(0.055).add(0.6);
    const thin = share.oneMinus();

    return createGlowPaint({
      positionNode: place
        .add(way.mul(positionGeometry.x).mul(size).mul(length).mul(4))
        .add(aside.mul(positionGeometry.y).mul(size).mul(thin)),
      colorNode: mix(vec3(1), tone, smoothstep(0, 0.25, share)),
    });
  },
};

/** Four corners that become a star, drawn flat to the camera. */
const STAR_CORNERS = [0, 1, 0.16, 0.16, 1, 0, 0.16, -0.16, 0, -1, -0.16, -0.16, -1, 0, -0.16, 0.16];

function createStar(): BufferGeometry {
  const corners = Array.from({ length: STAR_CORNERS.length / 2 }, (_, corner) => [
    STAR_CORNERS[corner * 2] ?? 0,
    STAR_CORNERS[corner * 2 + 1] ?? 0,
    0,
  ]).flat();

  return new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(corners), 3))
    .setIndex([7, 0, 1, 1, 2, 3, 3, 4, 5, 5, 6, 7, 7, 1, 3, 7, 3, 5]);
}

const SHAPES: Record<PieceShape, () => BufferGeometry> = {
  puff: () =>
    mergeGeometries(
      BALLS.map(([x, y, z, radius]) => new SphereGeometry(radius, 9, 7).translate(x, y, z)),
    ),
  petal: () => createPetal().scale(3.3, 3.3, 3.3), // so its size is in meters, from end to end
  blossom: () => createBlossomPetal().scale(3.3, 3.3, 3.3),
  /** A long splinter with flat faces. */
  shard: () => new OctahedronGeometry(1).scale(0.42, 1.25, 0.3),
  glint: createStar,
  /** A diamond, sharp at both ends. */
  spark: () =>
    new BufferGeometry()
      .setAttribute(
        "position",
        new BufferAttribute(new Float32Array([-1, 0, 0, 0, -1, 0, 1, 0, 0, 0, 1, 0]), 3),
      )
      .setIndex([0, 1, 2, 0, 2, 3]),
};

/** All the pieces of one shape, in a single drawing. The oldest ones give their place to the new. */
class Pieces {
  readonly mesh: Mesh;
  private readonly clock = uniform(0);
  private readonly start = new InstancedBufferAttribute(new Float32Array(MOST_PIECES * 4), 4);
  private readonly push = new InstancedBufferAttribute(new Float32Array(MOST_PIECES * 4), 4);
  private readonly look = new InstancedBufferAttribute(new Float32Array(MOST_PIECES * 4), 4);
  private next = 0;
  private lastEnd = 0;

  constructor(kind: PieceShape) {
    const base = SHAPES[kind]();
    const shape = new InstancedBufferGeometry();

    for (const [name, corners] of Object.entries(base.attributes)) {
      shape.setAttribute(name, corners);
    }

    shape.setIndex(base.getIndex());
    shape.setAttribute("start", this.start);
    shape.setAttribute("push", this.push);
    shape.setAttribute("look", this.look);
    shape.instanceCount = MOST_PIECES;
    this.push.array.fill(1); // a life of 0 seconds would divide by nothing
    this.mesh = new Mesh(shape, PAINTS[kind](followFlight(this.clock, WEIGHTS[kind])));
    this.mesh.frustumCulled = false; // the paint decides where each piece is
    this.mesh.renderOrder = LIGHTS.has(kind) ? DRAW_ORDER.effect : 0;
  }

  throw({ tones, count, speed, rise, size, seconds }: Burst, { x, y, z }: BurstPlace): void {
    const chance = (lowest: number, highest: number): number =>
      MathUtils.lerp(lowest, highest, MathUtils.seededRandom());
    const color = new Color();

    for (let piece = 0; piece < count; piece += 1) {
      const angle = ((piece + chance(0, 1)) / count) * Math.PI * 2;
      const force = speed * chance(0.45, 1.1);
      const up = force * rise * chance(0.4, 1.1);
      const life = seconds * chance(0.7, 1.15);

      this.start.setXYZW(this.next, x, y, z, this.clock.value);
      this.push.setXYZW(this.next, Math.sin(angle) * force, up, Math.cos(angle) * force, life);
      color.set(tones[piece % tones.length] ?? "#ffffff");
      this.look.setXYZW(this.next, color.r, color.g, color.b, size * chance(0.7, 1.25));
      this.next = (this.next + 1) % MOST_PIECES;
      this.lastEnd = Math.max(this.lastEnd, this.clock.value + life);
    }

    this.start.needsUpdate = true;
    this.push.needsUpdate = true;
    this.look.needsUpdate = true;
  }

  show(seconds: number): void {
    this.clock.value += seconds;
    this.mesh.visible = this.clock.value < this.lastEnd;
  }
}

/** Dust, petals and sparks that fly and disappear. */
export function createBursts(): Bursts {
  const pieces: Record<PieceShape, Pieces> = {
    puff: new Pieces("puff"),
    petal: new Pieces("petal"),
    blossom: new Pieces("blossom"),
    spark: new Pieces("spark"),
    shard: new Pieces("shard"),
    glint: new Pieces("glint"),
  };
  const all = Object.values(pieces);
  const object = new Group();

  object.add(...all.map(({ mesh }) => mesh));

  return {
    object,
    throw(burst, from) {
      pieces[burst.shape].throw(burst, from);
    },
    show(seconds) {
      for (const kind of all) {
        kind.show(seconds);
      }
    },
  };
}
