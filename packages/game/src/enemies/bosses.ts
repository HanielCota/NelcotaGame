import type { Foe } from "../combat/foe";
import type { GroundPoint } from "../geometry/shapes";
import type { Land } from "../map/lands/land";
import { landOf } from "../map/lands/lands";
import type { Phase } from "../phase";
import { type Enemy, hangEnemy, isEnemy } from "./enemy";
import { type BossKind, ENEMIES, type EnemyKind } from "./traits";

/** Who to defeat in a phase. */
export interface Roster {
  /** From the weakest, which is also the closest to the village. Any order counts. */
  readonly minis: readonly BossKind[];
  /** Comes when all the others are defeated, and its defeat ends the phase. */
  readonly last: BossKind;
}

const FARM: Roster = {
  minis: ["queenNut", "mudCashew", "goldCashew", "stoneCashew"],
  last: "kingCashew",
};

export const ROSTERS: Readonly<Record<Phase, Roster>> = {
  1: FARM,
  2: FARM,
  3: FARM,
  4: { minis: ["queenNut", "crabCashew", "mudCashew", "goldCashew"], last: "coconutKing" },
  5: { minis: ["queenNut", "cactusCashew", "goldCashew", "stoneCashew"], last: "fireSerpent" },
  6: { minis: [], last: "cajuBravo" },
};

/** Everybody to defeat in a phase, in the best order. */
export function bossesOf(phase: Phase): readonly BossKind[] {
  const { minis, last } = ROSTERS[phase];

  return [...minis, last];
}

/** Every boss of the game, once. */
export const BOSSES: readonly BossKind[] = [
  "queenNut",
  "mudCashew",
  "goldCashew",
  "stoneCashew",
  "kingCashew",
  "crabCashew",
  "coconutKing",
  "cactusCashew",
  "fireSerpent",
  "cajuBravo",
];

const LAST_BOSSES: ReadonlySet<EnemyKind> = new Set(Object.values(ROSTERS).map(({ last }) => last));

export function isLastBoss(kind: EnemyKind): boolean {
  return LAST_BOSSES.has(kind);
}

/** Null for the fruits of the trees. */
export function findBoss(kind: EnemyKind): BossKind | null {
  return BOSSES.find((boss) => boss === kind) ?? null;
}

function spotOf({ name, bossSpots }: Land, kind: BossKind): GroundPoint {
  const spot = bossSpots[kind];

  if (spot === undefined) {
    throw new Error(`The land "${name}" has no place for "${kind}".`);
  }

  return spot;
}

/** One of each, already on its feet. */
export function placeMiniBosses(phase: Phase): Enemy[] {
  return ROSTERS[phase].minis.map((kind, index) => {
    const home = spotOf(landOf(phase), kind);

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

/** The last boss, who waits above the arena until somebody enters it. The one of the wall wakes up at once. */
export function hangLastBoss(phase: Phase): Enemy {
  const { last } = ROSTERS[phase];
  const land = landOf(phase);
  const enemy = hangEnemy({
    id: "king-0",
    kind: last,
    phase,
    perch: land.lastPerch,
    home: spotOf(land, last),
    heading: 0,
  });

  return ENEMIES[last].isRooted ? { ...enemy, action: { kind: "rising", steps: 0 } } : enemy;
}

/** Before the last fight it is nowhere to be seen. */
export function hideLastBoss(phase: Phase): Enemy {
  return { ...hangLastBoss(phase), action: { kind: "gone", steps: 0 } };
}

export function isBossFoe(foe: Foe | undefined): foe is Enemy {
  return foe !== undefined && isEnemy(foe) && ENEMIES[foe.kind].isBoss;
}
