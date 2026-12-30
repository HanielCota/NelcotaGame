import { HEROES, type HeroKind } from "@nelcota/game";

import { findInput } from "../page";

const FIRST_HERO: HeroKind = "swordswoman";

export interface HeroChoice {
  read: () => HeroKind;
  /** Null for who never chose. */
  show: (hero: HeroKind | null) => void;
}

/** The faces of the screen before the match. */
export function createHeroChoice(onChoose: (hero: HeroKind) => void): HeroChoice {
  let chosen = FIRST_HERO;

  function show(hero: HeroKind | null): void {
    chosen = hero ?? FIRST_HERO;
    findInput(`hero-${chosen}`).checked = true;
  }

  for (const hero of HEROES) {
    findInput(`hero-${hero}`).addEventListener("change", () => {
      chosen = hero;
      onChoose(hero);
    });
  }

  show(null);

  return { read: () => chosen, show };
}
