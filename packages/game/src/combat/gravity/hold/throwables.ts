import { type GroundPoint, metersBetween } from "../../../geometry/shapes";
import type { LandmarkKind } from "../../../map/landmarks";
import { landAt } from "../../../map/lands/lands";
import { landmarksOf } from "../../../map/lands/wild";

/** What he throws when he lifts nobody. */
export const THROWABLES = ["stone", "crate", "barrel"] as const;

export type Throwable = (typeof THROWABLES)[number];

/** Where people live or work there are crates and barrels. Everywhere else there are stones. */
const STORES = [
  "house",
  "mill",
  "bandstand",
  "stall",
  "cart",
  "blocks",
  "hoist",
  "canoe",
] as const satisfies readonly LandmarkKind[];

const STORE_METERS = 11;

/** Every other thing of a store is a barrel. */
const BARREL_CHANCE = 0.5;

/** What there is to lift in a place. */
export function throwableAt(place: GroundPoint, chance: () => number): Throwable {
  const land = landAt(place);
  const isStored = STORES.flatMap((kind) => landmarksOf(land, kind)).some(
    (store) => metersBetween(store, place) < STORE_METERS,
  );

  if (!isStored) {
    return "stone";
  }

  return chance() < BARREL_CHANCE ? "barrel" : "crate";
}
