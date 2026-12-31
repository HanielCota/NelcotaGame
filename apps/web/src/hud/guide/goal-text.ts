import { bossesOf, type BossKind, isLastBoss, nextPhase, type Phase, ROSTERS } from "@nelcota/game";

import { describeArrival, describeGuard, describePhase } from "./phase-words";

export const VICTORY_NEWS = "Vitória! O sertão está livre";

/** How far everybody is in the match. */
export interface Progress {
  readonly phase: Phase;
  readonly defeatedBosses: readonly BossKind[];
  /** How many times this phase already started again. */
  readonly losses: number;
}

/** Who the guide points to. Any order counts before the last one, but this one starts with the weakest. */
export function findNextBoss({
  phase,
  defeatedBosses,
}: Pick<Progress, "phase" | "defeatedBosses">): BossKind | null {
  return bossesOf(phase).find((boss) => !defeatedBosses.includes(boss)) ?? null;
}

function describeLastDefeat(phase: Phase, boss: string): string {
  const next = nextPhase(phase);

  return next === null ? VICTORY_NEWS : `${boss} caiu! ${describeArrival(next)}`;
}

/** What to tell everybody when the goal gets closer. Null when nothing changed. */
export function describeNews(
  before: Progress,
  after: Progress,
  nameOf: (boss: BossKind) => string,
): string | null {
  if (after.phase !== before.phase) {
    return describePhase(after.phase);
  }

  if (after.losses > before.losses) {
    return `De novo! ${describePhase(after.phase)}`;
  }

  const latest = after.defeatedBosses.findLast((boss) => !before.defeatedBosses.includes(boss));

  if (latest === undefined) {
    return null;
  }

  if (isLastBoss(latest)) {
    return describeLastDefeat(after.phase, nameOf(latest));
  }

  const { minis, last } = ROSTERS[after.phase];
  const missing = minis.length - after.defeatedBosses.length;

  if (missing === 0) {
    return `${nameOf(last)} acordou! Ele espera ${describeGuard(after.phase, last)}`;
  }

  return `${nameOf(latest)} fora de combate! ${missing === 1 ? "Falta 1 chefe" : `Faltam ${missing} chefes`}`;
}
