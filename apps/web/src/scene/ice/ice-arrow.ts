import {
  type ArrowKind,
  ARROWS,
  floorHeightAt,
  type GroundPoint,
  STEP_SECONDS,
} from "@nelcota/game";
import { Group, InstancedMesh, Mesh, type Object3D, PlaneGeometry } from "three";
import {
  cos,
  float,
  instanceIndex,
  mix,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createLyingLance } from "./ice-lance";
import { createHardIce, ICE } from "./ice-paint";

export const FLIGHT_HEIGHT = 1.45;

/** The light is born round, like the head of a comet. Higher is shorter. */
const ROUND_HEAD = 4;

/** The light of a shot of who stood still is this many times wider, so people see that it is stronger. */
const STEADY_WIDTH = 1.8;

/** What the ice archer shoots. */
type IceKind = Exclude<
  ArrowKind,
  "astralDart" | "strongDart" | "starCrystal" | "spark" | "strongSpark"
>;

interface IceArrowLook {
  /** How many times bigger than the shape. The camera is far. */
  size: number;
  /** The cold that it leaves behind, in meters. */
  tail: { meters: number; width: number };
  hasWind: boolean;
}

export const ARROW_LOOKS: Record<IceKind, IceArrowLook> = {
  iceArrow: { size: 1.15, tail: { meters: 3, width: 0.6 }, hasWind: false },
  strongIceArrow: { size: 1.5, tail: { meters: 4.4, width: 1 }, hasWind: false },
  volleyArrow: { size: 0.95, tail: { meters: 3.6, width: 0.52 }, hasWind: false },
  winterArrow: { size: 2.9, tail: { meters: 8.5, width: 2 }, hasWind: true },
};

/** An arrow of the match, at the moment of the picture. */
export interface ShownArrow extends GroundPoint {
  id: string;
  /** Who shot it. */
  owner: string;
  kind: ArrowKind;
  heading: number;
  isSteady: boolean;
  /** Seconds since it left the bow. */
  seconds: number;
}

/** An arrow, or only the tail of one that has just stopped. */
export type DrawnArrow = ShownArrow & {
  /** Null while it flies. */
  readonly stoppedSeconds: number | null;
};

export interface FlyingArrow<Kind extends ArrowKind> {
  object: Object3D;
  show: (arrow: DrawnArrow & { kind: Kind }) => void;
}

export function isIce(arrow: DrawnArrow): arrow is DrawnArrow & { kind: IceKind } {
  return Object.hasOwn(ARROW_LOOKS, arrow.kind);
}

/** How much of its tail is out now. The end of the tail goes on to where the arrow stopped. */
export function tailShareOf({ kind, seconds, stoppedSeconds }: DrawnArrow, meters: number): number {
  const { metersPerSecond } = ARROWS[kind];
  const flown = (seconds + STEP_SECONDS) * metersPerSecond;
  const behind = Math.min(flown, meters) - (stoppedSeconds ?? 0) * metersPerSecond;

  return Math.max(behind / meters, 0.001);
}

/** Cold air with torn borders: blue outside, white in the middle. */
function createTail(shape: PlaneGeometry, age: UniformNode<"float", number>): Mesh {
  const place = uv(); // y goes from 0, at the point, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const width = smoothstep(0.1, 1, place.y)
    .oneMinus()
    .mul(place.y.mul(ROUND_HEAD).clamp(0.0001, 1).sqrt());
  const hair = brushNoise(vec2(place.x.mul(5), place.y.mul(2.2).sub(age.mul(9)))).sub(0.5);
  const inside = width.sub(aside).add(hair.mul(0.9).mul(place.y));
  const cold = mix(paint(ICE.deep), paint(ICE.blue), past(inside, 0.12));
  const tail = new Mesh(
    shape,
    createGlowPaint({
      colorNode: mix(mix(cold, paint(ICE.pale), past(inside, 0.34)), vec3(1), past(inside, 0.6)),
      opacityNode: past(inside, 0).mul(mix(0.92, 0.35, place.y)),
    }),
  );

  tail.renderOrder = DRAW_ORDER.effect;

  return tail;
}

const STRANDS = 3;
const STRAND_PIECES = 40;
const STRAND_METERS = 5.4;

/** Ribbons of snow that turn around the biggest arrow. */
function createWind(age: UniformNode<"float", number>): InstancedMesh {
  const place = uv();
  const angle = place.x
    .mul(6.5)
    .add(float(instanceIndex).mul((Math.PI * 2) / STRANDS))
    .sub(age.mul(16));
  const radius = mix(0.35, 1.25, place.x.max(0.0001).pow(0.6));
  const taper = place.x.max(0.0001).mul(Math.PI).sin();
  const aside = place.y.sub(0.5).mul(2);
  const wind = new InstancedMesh(
    new PlaneGeometry(1, 1, STRAND_PIECES, 1),
    createGlowPaint({
      positionNode: vec3(
        sin(angle).mul(radius),
        cos(angle).mul(radius),
        float(3.2).sub(place.x.mul(STRAND_METERS)).add(aside.mul(taper).mul(0.2)),
      ),
      colorNode: mix(paint(ICE.blue), vec3(1), past(float(0.5).sub(aside.abs()), 0)),
      opacity: 0.9,
    }),
    STRANDS,
  );

  wind.frustumCulled = false; // the paint decides where it is
  wind.renderOrder = DRAW_ORDER.effect;

  return wind;
}

/** Prepares what every arrow of ice shares. */
export function createIceArrowMaker(): () => FlyingArrow<IceKind> {
  const lances = createHardIce(createLyingLance(), { isOverNight: true });
  // Its end is at the origin, and it goes back from there, lying down.
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);

  return () => {
    const age = uniform(0);
    const object = new Group();
    const lance = lances.clone(); // with the same paint, which is slow to prepare
    const tail = createTail(tailShape, age);
    const wind = createWind(age);

    object.add(lance, tail, wind);

    return {
      object,
      show(arrow) {
        const { kind, x, z, heading, isSteady, seconds, stoppedSeconds } = arrow;
        const { size, tail: cold, hasWind } = ARROW_LOOKS[kind];
        const wide = isSteady ? STEADY_WIDTH : 1;
        const share = tailShareOf(arrow, cold.meters);

        age.value = seconds;
        lance.scale.setScalar(size);
        lance.rotation.z = seconds * 9;
        tail.scale.set(cold.width * wide * share, 1, cold.meters * share);
        tail.position.z = size * 0.8;
        lance.visible = stoppedSeconds === null;
        wind.visible = hasWind && lance.visible;
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);
        object.rotation.y = heading;
      },
    };
  };
}
