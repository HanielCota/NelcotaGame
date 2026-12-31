import { type Enemy, isEnemy } from "../../enemies/enemy";
import { ENEMIES } from "../../enemies/traits";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";
import type { Strike } from "../strikes";

/** The seal that the moons leave on who enters their circle. A new one only starts the time again. */
export const MOON_SEAL = { seconds: 4 } as const;

/**
 * The shards around the feet of who has a seal. A dart breaks the one of the side that it comes
 * from, so who fights a boss walks around it. The seal stays when they are gone.
 */
export const SHARDS = {
  /** Of a common enemy, which has only one and may be hit from any side. */
  damage: 14,
  /** Of a boss, in the order in which they break. */
  bossDamage: [8, 12, 16, 30],
  /** From the skin of who has them. */
  awayMeters: 0.45,
} as const;

/** To the south, east, north and west, as the headings grow. */
const SIDES = [0, 1, 2, 3] as const;
const QUARTER = Math.PI / 2;

/**
 * What an enemy carries. There is only one in each, whoever put it there. The beam turns the moon
 * into a small eclipse, which waits for the end of the beam to break.
 */
export interface Seal {
  readonly kind: "moon" | "eclipse";
  /** Steps until it is gone. */
  readonly steps: number;
  /** The sides that are still whole. */
  readonly shards: readonly number[];
}

export function headingOfShard(side: number): number {
  return side * QUARTER;
}

/** Where a shard stands around the feet. */
export function placeOfShard(foe: Foe, side: number): GroundPoint {
  return pointAhead(foe, headingOfShard(side), foe.radius + SHARDS.awayMeters);
}

/** If each side has its own shard. */
function hasFourSides(enemy: Pick<Enemy, "kind">): boolean {
  return ENEMIES[enemy.kind].isBoss;
}

/** How many shards a new seal has. */
export function shardsOf(enemy: Pick<Enemy, "kind">): number {
  return hasFourSides(enemy) ? SIDES.length : 1;
}

/** What the moons leave on this one. */
export function newSeal(enemy: Pick<Enemy, "kind">): Seal {
  return {
    kind: "moon",
    steps: stepsIn(MOON_SEAL.seconds),
    shards: SIDES.slice(0, shardsOf(enemy)),
  };
}

/** If the crystals follow this one, and the beam breaks its seal. */
export function isSealed(foe: Foe): foe is Enemy & { readonly seal: Seal } {
  return isEnemy(foe) && foe.seal?.kind === "moon";
}

/** The seal after another one. An eclipse that already started goes on to its end. */
export function sealAfter(old: Seal | null, next: Seal): Seal {
  return old?.kind === "eclipse" ? old : next;
}

export function stepSeal(seal: Seal | null): Seal | null {
  return seal === null || seal.steps <= 1 ? null : { ...seal, steps: seal.steps - 1 };
}

/** A shard that a dart breaks. */
interface BrokenShard {
  readonly side: number;
  readonly strike: Strike;
}

/** The shard of the side that this dart comes from, or null when there is none left there. */
export function shardBrokenBy({ from, to }: Strike, foe: Foe): BrokenShard | null {
  if (!isSealed(foe)) {
    return null;
  }

  const { shards } = foe.seal;
  const isBoss = hasFourSides(foe);
  const turns = Math.round(headingTo(to, from) / QUARTER);
  const side = isBoss ? (turns + SIDES.length) % SIDES.length : 0;

  if (!shards.includes(side)) {
    return null;
  }

  const isLast = isBoss && shards.length === 1;
  const damage = isBoss ? SHARDS.bossDamage[SIDES.length - shards.length] : SHARDS.damage;

  return {
    side,
    strike: {
      kind: isLast ? "lastShard" : "shardBreak",
      from,
      to: placeOfShard(foe, side),
      hits: [{ foe, damage: damage ?? SHARDS.damage }],
    },
  };
}
