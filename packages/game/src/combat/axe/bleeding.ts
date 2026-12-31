import { isEnemy } from "../../enemies/enemy";
import type { Foe } from "../foe";

/** There is only one wound in each enemy, whoever opens it. */
export const BLEEDING = { seconds: 4, secondsPerDrop: 1, damage: 4 } as const;

export function isBleeding(foe: Foe): boolean {
  return isEnemy(foe) && foe.bleedSteps > 0;
}
