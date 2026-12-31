import { STRIKE_EFFECTS } from "../combat/strikes";
import { turnBetween } from "../geometry/blend";
import { headingTo } from "../geometry/shapes";
import type { Blow } from "./blows";
import type { Enemy, EnemyAction } from "./enemy";
import { ENEMIES } from "./traits";

/** What still goes through the shield, compared with the whole damage. */
export const BLOCKED_SHARE = 0.2;

/** To each side of where it looks, in radians. */
const SHIELD_REACH = 1.15;

/** While it does this the shield is in front of it. After its own blow it lowers the arm to breathe. */
const RAISES: ReadonlySet<EnemyAction["kind"]> = new Set(["calm", "chase", "windup"]);

/**
 * If the shield stops a blow. A strong blow goes through it, and so do the common ones that come
 * from the side or from behind.
 */
export function isBlocked(enemy: Enemy, { strike, from }: Pick<Blow, "strike" | "from">): boolean {
  const { isLight, isQuiet } = STRIKE_EFFECTS[strike];
  // A fire burns the whole body, wherever it came from.
  const isStoppable = isLight && !isQuiet && strike !== "ember";

  if (!ENEMIES[enemy.kind].hasShield || !isStoppable || !RAISES.has(enemy.action.kind)) {
    return false;
  }

  return Math.abs(turnBetween(enemy.heading, headingTo(enemy, from))) <= SHIELD_REACH;
}
