import type { GroundPoint } from "../geometry/shapes";
import { type Enemy, type EnemyKind, hangEnemy, type MiniBossKind } from "./enemy";

/**
 * Where each mini boss stands guard: beside a side trail, and never where people arrive, so nobody
 * starts this fight without choosing it. No crown of a tree hides these places from the camera.
 */
const MINI_BOSS_SPOTS: Record<MiniBossKind, GroundPoint> = {
  /** On the dust of the quarry, by the way to the bandstand. */
  stoneCashew: { x: 33.4, z: -2.8 },
  /** On the trail that goes from the marsh to the watermill. */
  mudCashew: { x: -41, z: -16 },
  /** On the narrow trail from the quarry to the stone circle. */
  goldCashew: { x: 19.4, z: -30.6 },
  /** On the shore of the lagoon, between the pier and the ranch. */
  queenNut: { x: -18.5, z: 19 },
};

/** Everybody to defeat in a match, from the weakest, which is also the closest to the ranch. */
export const MINI_BOSSES: readonly MiniBossKind[] = [
  "queenNut",
  "mudCashew",
  "goldCashew",
  "stoneCashew",
];

/** Null for the fruits of the trees. */
export function findMiniBoss(kind: EnemyKind): MiniBossKind | null {
  return MINI_BOSSES.find((boss) => boss === kind) ?? null;
}

/** One of each, already on its feet. */
export function placeMiniBosses(): Enemy[] {
  return MINI_BOSSES.map((kind, index) => {
    const home = MINI_BOSS_SPOTS[kind];

    return hangEnemy({
      id: `mini-boss-${index}`,
      kind,
      perch: { ...home, height: 0 },
      home,
      heading: 0,
    });
  });
}
