import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { hasFloor } from "../../movement/floor";
import { isInsideSolid } from "../../movement/solids";

/** Turns to try, in radians, from the straight way to almost back. */
const TURNS = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].flatMap((turn) => [turn, -turn]);

/** How much it prefers the side that it already took. Without this it would change its mind forever. */
const LOYALTY = 0.8;

/** How far ahead it looks for something in the way, in meters. */
const LOOKS = [0.45, 0.9];

/** A body on its way: where it is, where it looks and the room that its feet need. */
interface Walker extends GroundPoint {
  readonly heading: number;
  readonly feet: number;
}

function isOpen(from: Walker, heading: number, metersLeft: number): boolean {
  return LOOKS.every((look) => {
    const spot = pointAhead(from, heading, Math.min(look, metersLeft));

    return hasFloor(spot) && !isInsideSolid(spot, from.feet);
  });
}

/** Where to walk now to reach a place: straight, or around the thing that stands in the way. */
export function headingAround(from: Walker, target: GroundPoint): number {
  const straight = headingTo(from, target);
  const metersLeft = metersBetween(from, target);
  const facing = turnBetween(straight, from.heading);
  let best = 0;
  let leastEffort = Infinity;

  for (const turn of TURNS) {
    const effort = Math.abs(turn) + Math.abs(facing - turn) * LOYALTY;

    if (effort < leastEffort && isOpen(from, straight + turn, metersLeft)) {
      best = turn;
      leastEffort = effort;
    }
  }

  return straight + best;
}
