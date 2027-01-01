import { clamp } from "../geometry/blend";
import { type GroundPoint, headingTo, metersBetween } from "../geometry/shapes";

/** Somebody or something that a blade can reach. */
export interface Foe extends GroundPoint {
  readonly id: string;
  readonly radius: number;
  /** Meters above the ground, for who can leave it. */
  readonly height?: number;
}

/** From a point to the skin of the foe. */
export function gapTo(from: GroundPoint, foe: Foe): number {
  return metersBetween(from, foe) - foe.radius;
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

/** The way out for a body that is over a foe. A body with a name does not push itself. */
export function pushFromFoes(
  body: GroundPoint & { readonly id?: string },
  bodyRadius: number,
  foes: readonly Foe[],
  mostPush = MOST_PUSH,
): GroundPoint {
  const spot = { x: body.x, z: body.z };

  for (const foe of foes) {
    // Who is in the air is in nobody's way.
    if (foe.id === body.id || (foe.height !== undefined && foe.height > 0)) {
      continue;
    }

    const reach = bodyRadius + foe.radius;

    // Almost everybody is too far to touch, and this is cheaper than the exact distance.
    if (Math.abs(foe.x - spot.x) > reach || Math.abs(foe.z - spot.z) > reach) {
      continue;
    }

    const depth = bodyRadius - gapTo(spot, foe);

    if (depth > 0) {
      const heading = headingTo(foe, spot);
      const push = Math.min(depth, mostPush);

      spot.x += Math.sin(heading) * push;
      spot.z += Math.cos(heading) * push;
    }
  }

  return { x: spot.x - body.x, z: spot.z - body.z };
}
