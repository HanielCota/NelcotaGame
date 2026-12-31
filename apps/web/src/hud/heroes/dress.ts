import type { HeroKind, OutfitName } from "@nelcota/game";

import { findPart, setText } from "../page";
import { HERO_LOOKS, type HeroMove } from "./hero-looks";
import { artOf } from "./outfit-looks";

const MOVES: readonly HeroMove[] = ["swing", "whirlwind", "dash", "parry", "skySword"];

/** Every part of the page with this attribute, or only with this value of it. */
function findAll(attribute: string, value?: string): NodeListOf<HTMLElement> {
  const wanted = value === undefined ? attribute : `${attribute}="${value}"`;

  return document.querySelectorAll<HTMLElement>(`[${wanted}]`);
}

function showPictures(pictures: Iterable<HTMLElement>, source: string): void {
  for (const picture of pictures) {
    if (picture instanceof HTMLImageElement) {
      picture.src = source;
    }
  }
}

function showTexts(parts: Iterable<HTMLElement>, text: string): void {
  for (const part of parts) {
    setText(part, text);
  }
}

/**
 * Puts the face, the names, the color and the pictures of a hero in the page. `data-move-name`,
 * `data-move-about` and `data-move-icon` say which move a part is about, and `data-hero` keeps a
 * part for one hero.
 */
export function createDress(): (hero: HeroKind, outfit: OutfitName | null) => void {
  const power = findPart("power");
  let worn: HeroKind | null = null;
  let drawn = "";

  return (hero, outfit) => {
    const art = artOf(hero, outfit);

    if (art !== drawn) {
      drawn = art;
      showPictures(findAll("data-hero-art"), art);
    }

    if (hero === worn) {
      return;
    }

    worn = hero;

    const { role, about, portrait, color, moves } = HERO_LOOKS[hero];

    document.documentElement.style.setProperty("--hero", color);
    showPictures(findAll("data-hero-face"), portrait);
    showTexts(findAll("data-hero-role"), role);
    showTexts(findAll("data-hero-about"), about);
    power.ariaLabel = `Força do golpe ${moves.skySword.name}`;

    for (const move of MOVES) {
      showTexts(findAll("data-move-name", move), moves[move].name);
      showTexts(findAll("data-move-about", move), moves[move].about);
      showPictures(findAll("data-move-icon", move), moves[move].icon);
    }

    for (const part of document.querySelectorAll<HTMLElement>("[data-hero]")) {
      part.hidden = part.dataset["hero"] !== hero;
    }
  };
}
