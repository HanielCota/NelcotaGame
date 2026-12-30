import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";

/** A whole circle, a ring with a safe middle or a slice, all of them around one point. */
export interface Arc extends GroundPoint {
  readonly kind: "arc";
  /** Nothing happens closer than this to the middle. */
  readonly inner: number;
  readonly radius: number;
  readonly heading: number;
  /** From the heading to each side, in radians. Half a turn is the whole circle. */
  readonly halfAngle: number;
}

/** A straight way that starts at one point. */
export interface Lane extends GroundPoint {
  readonly kind: "lane";
  readonly heading: number;
  readonly meters: number;
  readonly halfWidth: number;
}

/** The ground that one blow touches. */
export type Shape = Arc | Lane;

export function circle({ x, z }: GroundPoint, radius: number): Arc {
  return ring({ x, z }, 0, radius);
}

export function ring({ x, z }: GroundPoint, inner: number, radius: number): Arc {
  return { kind: "arc", x, z, inner, radius, heading: 0, halfAngle: Math.PI };
}

export function slice(
  { x, z }: GroundPoint,
  heading: number,
  { radius, halfAngle }: Pick<Arc, "radius" | "halfAngle">,
): Arc {
  return { kind: "arc", x, z, inner: 0, radius, heading, halfAngle };
}

export function lane(
  { x, z }: GroundPoint,
  heading: number,
  { meters, halfWidth }: Pick<Lane, "meters" | "halfWidth">,
): Lane {
  return { kind: "lane", x, z, heading, meters, halfWidth };
}

/** If the middle of a body is over the shape. */
export function isInShape(shape: Shape, body: GroundPoint): boolean {
  const meters = metersBetween(shape, body);

  if (shape.kind === "arc") {
    const turn = Math.abs(turnBetween(shape.heading, headingTo(shape, body)));

    return meters >= shape.inner && meters <= shape.radius && turn <= shape.halfAngle;
  }

  const turn = headingTo(shape, body) - shape.heading;
  const ahead = Math.cos(turn) * meters;

  return (
    ahead >= 0 && ahead <= shape.meters && Math.abs(Math.sin(turn) * meters) <= shape.halfWidth
  );
}

/** Where who draws the blow puts its middle. */
export function middleOf(shape: Shape): GroundPoint {
  if (shape.kind === "lane") {
    return pointAhead(shape, shape.heading, shape.meters / 2);
  }

  const isWhole = shape.halfAngle >= Math.PI;

  return isWhole ? { x: shape.x, z: shape.z } : pointAhead(shape, shape.heading, shape.radius / 2);
}
