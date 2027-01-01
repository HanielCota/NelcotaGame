import {
  floorHeightAt,
  type GroundPoint,
  middleOf,
  ROCK,
  type Rock,
  type Shape,
} from "@nelcota/game";
import { Mesh, PlaneGeometry, Vector2, Vector3 } from "three";
import { atan, float, fract, mix, positionGeometry, positionWorld, step, uniform } from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";

/** Over the grass and the slabs, in meters. */
export const MARK_HEIGHT = 0.14;

const BORDER_METERS = 0.14;
const THICK_METERS = 0.32;
const NOTCH_METERS = 0.45;

/** After the blow, the whole shape shines for this long. */
export const FLASH_SECONDS = 0.22;

/** Something that lands along the way of a mark, from its start to its end. In shares of the way. */
export interface Sweep {
  /** How much of it already landed. Past 1, only the light behind it is left. */
  readonly passed: number;
  /** How long the light behind it is. */
  readonly tail: number;
  /** Up to where a guard raised now would meet the blow. */
  readonly called: number;
}

/** How a mark is in this instant. */
export interface MarkMoment {
  /** From 0, just announced, to 1, landing now. */
  readonly fill: number;
  /**
   * While a guard raised now would meet the blow. The border gets thicker, so nobody has to tell it
   * by the color.
   */
  readonly isCalling: boolean;
  /** From 1, when the blow landed, to 0. */
  readonly flash: number;
  /** Only when it does not land all at once. */
  readonly sweep?: Sweep;
}

/** What stops a blow on its way, so the ground behind it stays clean. */
export interface Shelter {
  /** Where the blow comes from. */
  readonly from: GroundPoint;
  readonly rocks: readonly Rock[];
}

export interface DangerMark {
  object: Mesh;
  show: (shape: Shape, moment: MarkMoment, shelter?: Shelter) => void;
}

const NO_SHELTER: Shelter = { from: { x: 0, z: 0 }, rocks: [] };

/** The radius of a rock that is not there: nothing is this close to it. */
const NO_ROCK = -1000;

/** A share of the shape before its start, and another one after its end. */
const NOWHERE = -1;
const EVERYWHERE = 2;

/** What the paint has to know about a shape, in meters and radians. */
function createMeasures() {
  return {
    half: uniform(new Vector2(1, 1)),
    inner: uniform(0),
    halfAngle: uniform(Math.PI),
    isLane: uniform(0),
    fill: uniform(0),
    /** Up to which share of the shape each of these goes. */
    called: uniform(NOWHERE),
    passed: uniform(NOWHERE),
    /** The light where the shape starts, and how much more there is at its end. */
    light: uniform(0),
    lightGrowth: uniform(0),
    from: uniform(new Vector2()),
    /** The place of each rock, and its radius. */
    rocks: Array.from({ length: ROCK.most }, () => uniform(new Vector3(0, 0, NO_ROCK))),
  };
}

type Measures = ReturnType<typeof createMeasures>;

/** Meters to the ground that the rocks protect, by the same rule that tells who gets hurt. */
function gapToShelter({ from, rocks }: Measures): Node<"float"> {
  const way = positionWorld.xz.sub(from);
  const length = way.dot(way).max(0.0001);

  return rocks.reduce<Node<"float">>((gap, rock) => {
    const toRock = rock.xy.sub(from);
    const nearest = way.mul(toRock.dot(way).div(length).clamp(0, 1));

    return gap.min(toRock.sub(nearest).length().sub(rock.z));
  }, float(1000));
}

/** Both shapes answer the same two questions: how far the border is, and how far the filling goes. */
function createMarkPaint(measures: Measures) {
  const { half, inner, halfAngle, isLane, fill, called, passed, light, lightGrowth } = measures;
  // The heading of the shape goes down in the plane.
  const spot = positionGeometry.xy.mul(half);
  const reach = spot.length();
  const angle = atan(spot.x, spot.y.negate()).abs();
  const isWhole = step(Math.PI - 0.001, halfAngle);

  // Beside the straight side of a slice, the border is this far.
  const aside = mix(halfAngle.sub(angle).mul(reach), float(1000), isWhole);
  const hole = mix(reach.sub(inner), float(1000), step(inner, 0.001));
  const arcGap = half.x.sub(reach).min(hole).min(aside);
  const laneGap = half.x.sub(spot.x.abs()).min(half.y.sub(spot.y.abs()));
  const gap = mix(arcGap, laneGap, isLane).min(gapToShelter(measures));

  const arcShare = reach.sub(inner).div(half.x.sub(inner));
  const laneShare = half.y.sub(spot.y).div(half.y.mul(2));
  const share = mix(arcShare, laneShare, isLane);

  const inside = past(gap, 0);
  const border = past(gap, BORDER_METERS).oneMinus();
  const thick = past(gap, THICK_METERS)
    .oneMinus()
    .mul(past(called.sub(share), 0));
  const filled = past(fill.sub(share), 0);
  const along = mix(angle.mul(reach), spot.y, isLane);
  const notches = step(0.5, fract(along.div(NOTCH_METERS * 2)));

  const red = mix(paint("#d9301f"), paint("#ff6a35"), filled);
  const gold = mix(red, paint("#ffe08a"), border.mul(notches.mul(0.5).add(0.5)));
  const lit = mix(gold, paint("#fff0b0"), thick);

  const landed = past(passed.sub(share), 0);
  const flash = light.add(share.mul(lightGrowth)).clamp(0, 1).mul(landed);

  return createGlowPaint({
    colorNode: mix(lit, paint("#fff8dc"), flash),
    opacityNode: mix(0.3, 0.6, filled)
      .max(border.max(thick).mul(0.95))
      .mul(landed.oneMinus())
      .add(flash.mul(0.85))
      .mul(inside),
  });
}

/** Fills up on the ground, and the blow lands when it is full. */
export function createDangerMark(): DangerMark {
  const measures = createMeasures();
  const { half, inner, halfAngle, isLane } = measures;
  const object = new Mesh(new PlaneGeometry(2, 2), createMarkPaint(measures));

  object.rotation.order = "XYZ";
  object.renderOrder = DRAW_ORDER.mark;

  function lay({ x, z }: GroundPoint, heading: number): void {
    // Over the water, and not at the bottom, where the banks would hide it.
    object.position.set(x, Math.max(floorHeightAt({ x, z }), 0) + MARK_HEIGHT, z);
    object.rotation.set(-Math.PI / 2, 0, heading);
    object.scale.set(half.value.x, half.value.y, 1);
  }

  /** All of it lands at once, or each part of it a little after the one before. */
  function time({ fill, isCalling, flash, sweep }: MarkMoment): void {
    const { called, passed, light, lightGrowth } = measures;

    measures.fill.value = fill;

    if (sweep === undefined) {
      called.value = isCalling ? EVERYWHERE : NOWHERE;
      passed.value = flash > 0 ? EVERYWHERE : NOWHERE;
      light.value = flash;
      lightGrowth.value = 0;

      return;
    }

    called.value = sweep.called;
    passed.value = sweep.passed;
    light.value = 1 - sweep.passed / sweep.tail;
    lightGrowth.value = 1 / sweep.tail;
  }

  function protect({ from, rocks }: Shelter): void {
    measures.from.value.set(from.x, from.z);

    for (const [index, { value }] of measures.rocks.entries()) {
      const rock = rocks[index];

      value.set(rock?.x ?? 0, rock?.z ?? 0, rock?.radius ?? NO_ROCK);
    }
  }

  return {
    object,
    show(shape, moment, shelter = NO_SHELTER) {
      time(moment);
      protect(shelter);
      isLane.value = Number(shape.kind === "lane");

      if (shape.kind === "lane") {
        half.value.set(shape.halfWidth, shape.meters / 2);
        lay(middleOf(shape), shape.heading);

        return;
      }

      half.value.set(shape.radius, shape.radius);
      inner.value = shape.inner;
      halfAngle.value = shape.halfAngle;
      lay(shape, shape.heading);
    },
  };
}
