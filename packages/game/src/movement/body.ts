import { type GroundPoint, lengthOf } from "../geometry/shapes";
import { hasFloor } from "./floor";
import { isInsideSolid, pushOut } from "./solids";

export const BODY_RADIUS = 0.35;

/** Turns to try, in radians, when something without a wall, such as deep water, is ahead. */
const WAYS_AROUND = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4];

/** If a body could stand there. */
export function fitsBody(place: GroundPoint, radius: number): boolean {
  return hasFloor(place) && !isInsideSolid(place, radius);
}

/** The first place, among the ways around, where a body fits and has a floor. */
function moveShortly(from: GroundPoint, meters: GroundPoint, radius: number): GroundPoint {
  for (const turn of WAYS_AROUND) {
    // Along the side of a shore only the part of the movement in that direction is left.
    const [cos, sin] = [Math.cos(turn) ** 2, Math.cos(turn) * Math.sin(turn)];
    const to = pushOut(
      {
        x: from.x + meters.x * cos + meters.z * sin,
        z: from.z + meters.z * cos - meters.x * sin,
      },
      radius,
    );

    if (fitsBody(to, radius)) {
      return to;
    }
  }

  return from;
}

/** Where a body ends after trying to move. A fast move goes in parts, or it would cross a wall. */
export function moveBody(
  { x, z }: GroundPoint,
  meters: GroundPoint,
  radius = BODY_RADIUS,
): GroundPoint {
  const length = lengthOf(meters.x, meters.z);

  if (length === 0) {
    return { x, z };
  }

  const parts = Math.ceil(length / BODY_RADIUS);
  let spot: GroundPoint = { x, z };

  for (let part = 0; part < parts; part += 1) {
    spot = moveShortly(spot, { x: meters.x / parts, z: meters.z / parts }, radius);
  }

  return spot;
}
