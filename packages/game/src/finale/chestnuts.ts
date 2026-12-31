import { isLastBoss } from "../enemies/bosses";
import { nextPhase, type Phase, PHASES } from "../phase";
import type { Surroundings } from "../surroundings";

/** The phases whose last boss leaves a chestnut. The last one is where they are used. */
export const CHESTNUT_PHASES: readonly Phase[] = PHASES.filter(
  (phase) => nextPhase(phase) !== null,
);

/**
 * How many chestnuts the group has. Each big boss leaves one, and nobody loses it: a phase that starts
 * again never takes back the ones of the phases before it.
 */
export function countChestnuts({
  phase,
  defeatedBosses,
}: Pick<Surroundings, "phase" | "defeatedBosses">): number {
  const before = CHESTNUT_PHASES.filter((other) => other < phase).length;

  return Math.min(before + Number(defeatedBosses.some(isLastBoss)), CHESTNUT_PHASES.length);
}
