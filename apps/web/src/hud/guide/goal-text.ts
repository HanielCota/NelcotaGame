import { MINI_BOSSES, type MiniBossKind } from "@nelcota/game";

export const START_NEWS = "Derrote os quatro chefes da campina";
export const VICTORY_NEWS = "Vitória! A campina está livre";

type Defeated = readonly MiniBossKind[];

/** Who the guide points to. Any order counts, but this one starts with the weakest. */
export function findNextBoss(defeated: Defeated): MiniBossKind | null {
  return MINI_BOSSES.find((boss) => !defeated.includes(boss)) ?? null;
}

/** What to tell everybody when the goal gets closer. Null when nothing changed. */
export function describeNews(
  before: Defeated,
  after: Defeated,
  nameOf: (boss: MiniBossKind) => string,
): string | null {
  const latest = after.findLast((boss) => !before.includes(boss));

  if (latest === undefined) {
    return null;
  }

  const missing = MINI_BOSSES.length - after.length;

  if (missing === 0) {
    return VICTORY_NEWS;
  }

  return `${nameOf(latest)} fora de combate! ${missing === 1 ? "Falta 1 chefe" : `Faltam ${missing} chefes`}`;
}
