import { BOSSES, type BossKind, MINI_BOSSES, nextPhase, type Phase } from "@nelcota/game";

export const VICTORY_NEWS = "Vitória! A campina está livre";

const PHASE_NAMES: Readonly<Record<Phase, string>> = {
  1: "Campina do Orvalho",
  2: "Campina do Poente",
  3: "Campina do Luar",
};

/** How far everybody is in the match. */
export interface Progress {
  readonly phase: Phase;
  readonly defeatedBosses: readonly BossKind[];
}

/** Who the guide points to. Any order counts before the king, but this one starts with the weakest. */
export function findNextBoss({ defeatedBosses }: Progress): BossKind | null {
  return BOSSES.find((boss) => !defeatedBosses.includes(boss)) ?? null;
}

export function describePhase(phase: Phase): string {
  return `Fase ${phase}: ${PHASE_NAMES[phase]}`;
}

function describeKingDefeat(phase: Phase, king: string): string {
  const next = nextPhase(phase);

  return next === null ? VICTORY_NEWS : `${king} caiu! A ${PHASE_NAMES[next]} vem aí`;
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

  const latest = after.defeatedBosses.findLast((boss) => !before.defeatedBosses.includes(boss));

  if (latest === undefined) {
    return null;
  }

  if (latest === "kingCashew") {
    return describeKingDefeat(after.phase, nameOf(latest));
  }

  const missing = MINI_BOSSES.length - after.defeatedBosses.length;

  if (missing === 0) {
    return `${nameOf("kingCashew")} acordou! Ele espera na Roda de Pedra`;
  }

  return `${nameOf(latest)} fora de combate! ${missing === 1 ? "Falta 1 chefe" : `Faltam ${missing} chefes`}`;
}
