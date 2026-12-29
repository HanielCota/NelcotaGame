import { clamp } from "../geometry/blend";
import { type GroundPoint, headingTo } from "../geometry/shapes";

/** Somebody or something that a blade can reach. */
export interface Foe extends GroundPoint {
  readonly id: string;
  readonly radius: number;
  /** Meters above the ground, for who can leave it. */
  readonly height?: number;
}

/** From a point to the skin of the foe. */
export function gapTo(from: GroundPoint, foe: Foe): number {
  return Math.hypot(foe.x - from.x, foe.z - from.z) - foe.radius;
}

/** From a straight way to the skin of the foe. */
export function gapToWay(from: GroundPoint, to: GroundPoint, foe: Foe): number {
  const alongX = to.x - from.x;
  const alongZ = to.z - from.z;
  const length = Math.max(alongX ** 2 + alongZ ** 2, 0.000_1);
  const share = ((foe.x - from.x) * alongX + (foe.z - from.z) * alongZ) / length;
  const nearest = clamp(share, 0, 1);

  return gapTo({ x: from.x + alongX * nearest, z: from.z + alongZ * nearest }, foe);
}

/** Meters that a body moves away in one step, so nobody jumps out of a foe. */
const MOST_PUSH = 0.12;

/** The way out for a body that is over a foe. */
export function pushFromFoes(
  body: GroundPoint,
  bodyRadius: number,
  foes: readonly Foe[],
): GroundPoint {
  let { x, z } = body;

  for (const foe of foes) {
    // Who is in the air is in nobody's way.
    if (foe.height !== undefined && foe.height > 0) {
      continue;
    }

    const depth = bodyRadius - gapTo({ x, z }, foe);

    if (depth > 0) {
      const heading = headingTo(foe, { x, z });
      const push = Math.min(depth, MOST_PUSH);

      x += Math.sin(heading) * push;
      z += Math.cos(heading) * push;
    }
  }

  return { x: x - body.x, z: z - body.z };
}
