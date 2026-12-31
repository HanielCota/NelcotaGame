import {
  bossesOf,
  type BossKind,
  isLastBoss,
  landOf,
  nextPhase,
  type Phase,
  ROSTERS,
} from "@nelcota/game";

import { describeFinaleNews, type FinaleMoment } from "./finale-text";
import { describeArrival, describeGuard, describePhase } from "./phase-words";

/** How far everybody is in the match. */
export interface Progress {
  readonly phase: Phase;
  readonly defeatedBosses: readonly BossKind[];
  /** How many times this phase already started again. */
  readonly losses: number;
  /** Null in every phase but the last one. */
  readonly finale: FinaleMoment | null;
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

  return next === null
    ? `${boss} caiu! Plante a castanha dele`
    : `${boss} soltou a castanha! ${describeArrival(next)}`;
}

/** What everybody sees while they rest, between the last boss of a phase and the next one. */
export function describeRest(phase: Phase): string {
  const next = nextPhase(phase);

  if (next === null || landOf(next) === landOf(phase)) {
    return "A castanha brilha, e o dia passa.";
  }

  return nextPhase(next) === null
    ? "O Riquinho levou a castanha para um tronco. Atrás dele!"
    : "O Riquinho levou a castanha. Atrás dele!";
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

  if (after.finale !== before.finale) {
    const news = describeFinaleNews(after.finale);

    if (news !== null) {
      return news;
    }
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
