import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { type Enemy, fullHealthOf, isInReach } from "./enemy";
import { ENEMIES } from "./traits";

/** Nobody goes after who is farther than this from their own place. */
export const LEASH_METERS = 22;

/** A common enemy also forgets who gets this far from it. */
const GIVE_UP_METERS = 18;

const HOME_METERS = 1.5;

/** Whether a boss is in a fight, or gave up and goes back to its place while it heals. */
export type BossWatch = "fighting" | "retreating";

export function isInsideLeash(
  { kind, home }: Pick<Enemy, "kind" | "home">,
  prey: GroundPoint,
): boolean {
  return ENEMIES[kind].isRooted || metersBetween(home, prey) <= LEASH_METERS;
}

/**
 * How far from it an enemy still goes after somebody. A boss has no limit of its own: the circle
 * around its place, which the page draws on the ground, is the whole rule.
 */
export function chaseMetersOf({ kind }: Pick<Enemy, "kind">): number {
  return ENEMIES[kind].isBoss ? Infinity : GIVE_UP_METERS;
}

export function isHome(enemy: Pick<Enemy, "x" | "z" | "home">): boolean {
  return metersBetween(enemy, enemy.home) <= HOME_METERS;
}

/** Null for who is not a boss, and for a boss at its place with all its health. */
export function watchOf(enemy: Enemy): BossWatch | null {
  if (!ENEMIES[enemy.kind].isBoss || !isInReach(enemy)) {
    return null;
  }

  if (enemy.action.kind !== "calm") {
    return "fighting";
  }

  return isHome(enemy) && enemy.health === fullHealthOf(enemy) ? null : "retreating";
}
