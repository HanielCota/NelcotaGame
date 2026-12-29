import { BOSSES, type BossKind, MINI_BOSSES } from "@nelcota/game";

export const START_NEWS = "Derrote os quatro chefes da campina";
export const KING_NEWS = "O Cajuzão acordou! Ele espera na Roda de Pedra";
export const VICTORY_NEWS = "Vitória! A campina está livre";

type Defeated = readonly BossKind[];

/** Who the guide points to. Any order counts before the king, but this one starts with the weakest. */
export function findNextBoss(defeated: Defeated): BossKind | null {
  return BOSSES.find((boss) => !defeated.includes(boss)) ?? null;
}

/** What to tell everybody when the goal gets closer. Null when nothing changed. */
export function describeNews(
  before: Defeated,
  after: Defeated,
  nameOf: (boss: BossKind) => string,
): string | null {
  const latest = after.findLast((boss) => !before.includes(boss));

  if (latest === undefined) {
    return null;
  }

  if (latest === "kingCashew") {
    return VICTORY_NEWS;
  }

  const missing = MINI_BOSSES.length - after.length;

  if (missing === 0) {
    return KING_NEWS;
  }

  return `${nameOf(latest)} fora de combate! ${missing === 1 ? "Falta 1 chefe" : `Faltam ${missing} chefes`}`;
}
