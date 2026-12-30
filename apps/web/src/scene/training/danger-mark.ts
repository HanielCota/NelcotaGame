import { floorHeightAt, type GroundPoint, middleOf, type Shape } from "@nelcota/game";
import { Mesh, PlaneGeometry, Vector2 } from "three";
import { atan, float, fract, mix, positionGeometry, step, uniform } from "three/tsl";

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
}

export interface DangerMark {
  object: Mesh;
  show: (shape: Shape, moment: MarkMoment) => void;
}

/** What the paint has to know about a shape, in meters and radians. */
function createMeasures() {
  return {
    half: uniform(new Vector2(1, 1)),
    inner: uniform(0),
    halfAngle: uniform(Math.PI),
    isLane: uniform(0),
    fill: uniform(0),
    calling: uniform(0),
    flash: uniform(0),
  };
}

type Measures = ReturnType<typeof createMeasures>;

/** Both shapes answer the same two questions: how far the border is, and how far the filling goes. */
function createMarkPaint({ half, inner, halfAngle, isLane, fill, calling, flash }: Measures) {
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
  const gap = mix(arcGap, laneGap, isLane);

  const arcShare = reach.sub(inner).div(half.x.sub(inner));
  const laneShare = half.y.sub(spot.y).div(half.y.mul(2));
  const share = mix(arcShare, laneShare, isLane);

  const inside = past(gap, 0);
  const border = past(gap, BORDER_METERS).oneMinus();
  const thick = past(gap, THICK_METERS).oneMinus().mul(calling);
  const filled = past(fill.sub(share), 0);
  const along = mix(angle.mul(reach), spot.y, isLane);
  const notches = step(0.5, fract(along.div(NOTCH_METERS * 2)));

  const red = mix(paint("#d9301f"), paint("#ff6a35"), filled);
  const gold = mix(red, paint("#ffe08a"), border.mul(notches.mul(0.5).add(0.5)));
  const lit = mix(gold, paint("#fff0b0"), thick);

  return createGlowPaint({
    colorNode: mix(lit, paint("#fff8dc"), flash),
    opacityNode: mix(0.3, 0.6, filled)
      .max(border.max(thick).mul(0.95))
      .mul(step(flash, 0.001))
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
    object.position.set(x, floorHeightAt({ x, z }) + MARK_HEIGHT, z);
    object.rotation.set(-Math.PI / 2, 0, heading);
    object.scale.set(half.value.x, half.value.y, 1);
  }

  return {
    object,
    show(shape, { fill, isCalling, flash }) {
      measures.fill.value = fill;
      measures.calling.value = Number(isCalling);
      measures.flash.value = flash;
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
