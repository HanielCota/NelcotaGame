import { type Enemy, isEnemy } from "../../enemies/enemy";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";

/**
 * A wound that goes on hurting after the blow. There is only one in each enemy, whoever opens it:
 * another one only makes it last as long as a new one.
 */
export const BLEEDING = { seconds: 4, damagePerSecond: 4 } as const;

const DROP_STEPS = stepsIn(1);

export function isBleeding(foe: Foe): boolean {
  return isEnemy(foe) && foe.bleedSteps > 0;
}

/**
 * The steps of a wound that was opened again. The next drop falls when it was going to, so blows
 * that come faster than the drops do not hold them back.
 */
export function renewedBleeding(bleedSteps: number): number {
  const beforeDrop = bleedSteps === 0 ? DROP_STEPS - 1 : (bleedSteps - 1) % DROP_STEPS;

  return stepsIn(BLEEDING.seconds) - DROP_STEPS + beforeDrop + 1;
}

/** If a drop falls in the step that comes now, and hurts. */
export function isDripping({ bleedSteps }: Pick<Enemy, "bleedSteps">): boolean {
  return bleedSteps > 0 && (bleedSteps - 1) % DROP_STEPS === 0;
}
