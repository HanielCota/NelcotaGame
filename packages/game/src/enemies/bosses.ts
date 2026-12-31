import type { GroundPoint } from "../geometry/shapes";
import { STONE_CIRCLE } from "../map/places";
import type { Phase } from "../phase";
import { type Enemy, hangEnemy } from "./enemy";
import { type BossKind, type EnemyKind, type MiniBossKind } from "./traits";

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

/** On the side of the circle that faces his tree, so who has just arrived has room to get ready. */
const KING_SPOT: GroundPoint = { x: STONE_CIRCLE.x, z: STONE_CIRCLE.z - 5.5 };

/** The end of a branch of the ancient tree. */
const KING_PERCH = { x: 4, z: -55.7, height: 7.4 } as const;

/** Who calls the king when all of them are defeated, from the weakest, which is also the closest to the ranch. */
export const MINI_BOSSES: readonly MiniBossKind[] = [
  "queenNut",
  "mudCashew",
  "goldCashew",
  "stoneCashew",
];

/** Everybody to defeat in a match, in the best order. */
export const BOSSES: readonly BossKind[] = [...MINI_BOSSES, "kingCashew"];

/** Null for the fruits of the trees. */
export function findBoss(kind: EnemyKind): BossKind | null {
  return BOSSES.find((boss) => boss === kind) ?? null;
}

/** One of each, already on its feet. */
export function placeMiniBosses(phase: Phase): Enemy[] {
  return MINI_BOSSES.map((kind, index) => {
    const home = MINI_BOSS_SPOTS[kind];

    return hangEnemy({
      id: `mini-boss-${index}`,
      kind,
      phase,
      perch: { ...home, height: 0 },
      home,
      heading: 0,
    });
  });
}

/** The king, who hangs from his branch until somebody enters the stone circle. */
export function hangKing(phase: Phase): Enemy {
  return hangEnemy({
    id: "king-0",
    kind: "kingCashew",
    phase,
    perch: KING_PERCH,
    home: KING_SPOT,
    heading: 0,
  });
}

/** Before the last fight he is nowhere to be seen. */
export function hideKing(phase: Phase): Enemy {
  return { ...hangKing(phase), action: { kind: "gone", steps: 0 } };
}
