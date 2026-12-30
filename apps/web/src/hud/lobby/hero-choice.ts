import { HEROES, type HeroKind } from "@nelcota/game";

import { findInput } from "../page";

export const HERO_STORAGE_KEY = "nelcota-hero";

const FIRST_HERO: HeroKind = "swordswoman";

/** Anybody can change what the browser keeps. */
export function readHero(text: string | null): HeroKind {
  return HEROES.find((hero) => hero === text) ?? FIRST_HERO;
}

/** Who this person played with the last time, in this browser. */
function loadHero(): HeroKind {
  try {
    return readHero(localStorage.getItem(HERO_STORAGE_KEY));
  } catch (error) {
    console.warn("The browser did not open the saved hero.", error);

    return FIRST_HERO;
  }
}

function saveHero(hero: HeroKind): void {
  try {
    localStorage.setItem(HERO_STORAGE_KEY, hero);
  } catch (error) {
    console.warn("The browser did not save the hero.", error);
  }
}

export interface HeroChoice {
  read: () => HeroKind;
}

/** The two faces of the screen before the match. */
export function createHeroChoice(onChoose: (hero: HeroKind) => void): HeroChoice {
  let chosen = loadHero();

  for (const hero of HEROES) {
    const option = findInput(`hero-${hero}`);

    option.checked = hero === chosen;
    option.addEventListener("change", () => {
      chosen = hero;
      saveHero(hero);
      onChoose(hero);
    });
  }

  return { read: () => chosen };
}
