import { type GroundPoint, metersBetween, pointAhead } from "../geometry/shapes";
import type { Land } from "../map/lands/land";
import type { PlaceName } from "../map/places";
import { BODY_RADIUS } from "../movement/body";
import { hasFloor } from "../movement/floor";
import { isInsideSolid } from "../movement/solids";

/** From who arrived first to the others. The deck of the lagoon is too narrow for one circle. */
const CIRCLES_METERS = [1.5, 3];

/** The least that keeps two bodies apart. */
const APART_METERS = 1.1;

/** East, west, and then all the way around, so two people stand side by side in the picture. */
const HEADINGS = [2, 6, 0, 4, 1, 3, 5, 7].map((eighth) => (eighth * Math.PI) / 4);

function isFree(spot: GroundPoint, others: readonly GroundPoint[]): boolean {
  return others.every((other) => metersBetween(spot, other) >= APART_METERS);
}

/** Where somebody appears in a place of a land: beside who is already there, and not inside them. */
export function arriveAt(
  name: PlaceName,
  { places }: Pick<Land, "places">,
  others: readonly GroundPoint[],
): GroundPoint {
  const middle = places[name];
  const around = CIRCLES_METERS.flatMap((meters) =>
    HEADINGS.map((heading) => pointAhead(middle, heading, meters)),
  );
  const spots = [middle, ...around].filter(
    (spot) => hasFloor(spot) && !isInsideSolid(spot, BODY_RADIUS),
  );

  return spots.find((spot) => isFree(spot, others)) ?? middle;
}
