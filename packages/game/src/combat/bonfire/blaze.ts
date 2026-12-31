import { type Enemy, isEnemy } from "../../enemies/enemy";
import type { Foe } from "../foe";

/**
 * The fire that she leaves on an enemy. There is only one in each, whoever lit it, and another one
 * only starts its time again.
 */
export const BLAZE = { seconds: 3, secondsPerDrop: 0.5, damage: 3 } as const;

export function isBlazing(foe: Foe): foe is Enemy {
  return isEnemy(foe) && foe.blazeSteps > 0;
}
