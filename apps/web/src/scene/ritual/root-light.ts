import {
  floorHeightAt,
  type GroundPoint,
  headingTo,
  metersBetween,
  pointAhead,
} from "@nelcota/game";
import { BufferAttribute, BufferGeometry, Mesh } from "three";
import { attribute, mix, smoothstep, uniform, vec2 } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { WATER_LEVEL_METERS } from "../water/water-level";

const STEP_METERS = 0.45;
const HALF_WIDTH = 0.42;
const LIFT_METERS = 0.07;

/** How far a root goes to each side of the straight way. */
const WANDER_METERS = 3.4;
const TREMOR_METERS = 0.55;

/** The light arrives anywhere in a few seconds. */
const RUN_METERS_PER_SECOND = 26;

/** The parts of the line that run to the altar all the time. */
const PULSE_METERS = 7;
const PULSES_PER_SECOND = 0.55;

export interface RootLight {
  readonly object: Mesh;
  show: (seconds: number, isFree: boolean) => void;
}

/** The root goes from one point to the other as roots do, and never straight. */
export function wayOfRoot(from: GroundPoint, to: GroundPoint, key: number): GroundPoint[] {
  const meters = metersBetween(from, to);
  const heading = headingTo(from, to);
  const steps = Math.max(Math.ceil(meters / STEP_METERS), 1);
  const side = key % 2 === 0 ? 1 : -1;

  return Array.from({ length: steps + 1 }, (_, index) => {
    const share = index / steps;
    const ends = Math.sin(share * Math.PI);
    const wander = Math.sin(share * Math.PI * 2 + key) * WANDER_METERS * side;
    const tremor = Math.sin(share * meters * 0.9 + key * 3) * TREMOR_METERS;
    const straight = pointAhead(from, heading, meters * share);

    return pointAhead(straight, heading + Math.PI / 2, (wander + tremor) * ends);
  });
}

/** Over the ground, or over the water where the root goes below it. */
function heightAt(place: GroundPoint): number {
  return Math.max(floorHeightAt(place), WATER_LEVEL_METERS) + LIFT_METERS;
}

function createRibbon(way: readonly GroundPoint[]): { shape: BufferGeometry; meters: number } {
  const positions = new Float32Array(way.length * 2 * 3);
  const places = new Float32Array(way.length * 2 * 2);
  const corners: number[] = [];
  let meters = 0;

  way.forEach((point, index) => {
    const before = way[index - 1] ?? point;
    const after = way[index + 1] ?? point;
    const heading = headingTo(before, after);

    meters += metersBetween(before, point);

    for (const [row, side] of [-1, 1].entries()) {
      const edge = pointAhead(point, heading + (side * Math.PI) / 2, HALF_WIDTH);
      const corner = index * 2 + row;

      positions.set([edge.x, heightAt(edge), edge.z], corner * 3);
      places.set([meters, side], corner * 2);
    }

    if (index > 0) {
      const first = (index - 1) * 2;

      corners.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    }
  });

  return {
    shape: new BufferGeometry()
      .setAttribute("position", new BufferAttribute(positions, 3))
      .setAttribute("place", new BufferAttribute(places, 2))
      .setIndex(corners),
    meters,
  };
}

/**
 * Only light: the ground above the root does not open. It is born visible, so its paint is prepared
 * together with the rest of the scene.
 */
export function createRootLight(from: GroundPoint, to: GroundPoint, key: number): RootLight {
  const { shape, meters } = createRibbon(wayOfRoot(from, to, key));
  const reached = uniform(0);
  const age = uniform(0);
  const place = attribute<"vec2">("place", "vec2");
  const along = place.x;
  const aside = place.y.abs();
  const roughness = brushNoise(vec2(along.mul(0.8), place.y.mul(0.7).add(key))).sub(0.5);
  const edge = aside.add(roughness.mul(0.2));
  const core = smoothstep(0.42, 0.32, edge);
  const rim = smoothstep(0.66, 0.56, edge);
  const halo = smoothstep(1, 0.4, aside).mul(0.3);
  const pulse = along
    .div(PULSE_METERS)
    .sub(age.mul(PULSES_PER_SECOND))
    .fract()
    .sub(0.5)
    .abs()
    .mul(2);
  const spark = smoothstep(0.72, 1, pulse);
  const front = smoothstep(2.2, 0, reached.sub(along).abs());
  const isReached = smoothstep(0, 0.6, reached.sub(along));
  const object = new Mesh(
    shape,
    createGlowPaint({
      colorNode: mix(
        mix(paint("#e0700f"), paint("#ffcf3a"), core),
        paint("#fffbe0"),
        core.mul(spark.max(front)),
      ),
      // The dark side of the line keeps it clear over the stones and in the light of the day.
      opacityNode: core.mul(0.95).max(rim.mul(0.8)).max(halo).mul(isReached),
    }),
  );
  let isStarted = false;

  object.renderOrder = DRAW_ORDER.mark;

  return {
    object,
    show(seconds, isFree) {
      // Who arrives when the tree is already free finds the whole line.
      const isLate = isFree && !isStarted;

      isStarted = true;
      age.value += seconds;
      object.visible = isFree;

      if (!isFree) {
        reached.value = 0;

        return;
      }

      reached.value = isLate
        ? meters + 3
        : Math.min(reached.value + seconds * RUN_METERS_PER_SECOND, meters + 3);
    },
  };
}
