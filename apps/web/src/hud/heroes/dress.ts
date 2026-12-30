import type { HeroKind } from "@nelcota/game";

import { findPart, setText } from "../page";
import { HERO_LOOKS, type HeroMove } from "./hero-looks";

const MOVES: readonly HeroMove[] = ["swing", "whirlwind", "dash", "parry", "skySword"];

/** Every part of the page with this attribute and this value. */
function findAll(attribute: string, value: string): NodeListOf<HTMLElement> {
  return document.querySelectorAll<HTMLElement>(`[${attribute}="${value}"]`);
}

function showPicture(picture: Element | null, source: string): void {
  if (picture instanceof HTMLImageElement) {
    picture.src = source;
  }
}

/**
 * Puts the face, the names and the pictures of a hero in the page. `data-move-name` and
 * `data-move-icon` say which move a part is about, and `data-hero` keeps a part for one hero.
 */
export function createDress(): (hero: HeroKind) => void {
  const face = findPart("hero").querySelector(".ring img");
  const power = findPart("power");
  let worn: HeroKind | null = null;

  return (hero) => {
    if (hero === worn) {
      return;
    }

    worn = hero;

    const { portrait, moves } = HERO_LOOKS[hero];

    showPicture(face, portrait);
    power.ariaLabel = `Força da ${moves.skySword.name}`;

    for (const move of MOVES) {
      for (const name of findAll("data-move-name", move)) {
        setText(name, moves[move].name);
      }

      for (const icon of findAll("data-move-icon", move)) {
        showPicture(icon, moves[move].icon);
      }
    }

    for (const part of document.querySelectorAll<HTMLElement>("[data-hero]")) {
      part.hidden = part.dataset["hero"] !== hero;
    }
  };
}
