import { HEROES, type HeroKind } from "@nelcota/game";

import { findInput } from "../page";

/** The faces of the page of the heroes, and the ones of the forge. Both choose with who the person plays. */
const FACES = ["hero", "upgrade-hero"] as const;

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

    for (const faces of FACES) {
      findInput(`${faces}-${chosen}`).checked = true;
    }
  }

  for (const hero of HEROES) {
    for (const faces of FACES) {
      findInput(`${faces}-${hero}`).addEventListener("change", () => {
        show(hero);
        onChoose(hero);
      });
    }
  }

  show(null);

  return { read: () => chosen, show };
}
