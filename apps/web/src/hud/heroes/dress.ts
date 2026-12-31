import type { HeroKind, LeafStage, OutfitName } from "@nelcota/game";

import { findPart, setText } from "../page";
import { type ButtonLook, type HeroMove, USUAL_WORDS, type UsualWord } from "./hero-look";
import { HERO_LOOKS } from "./hero-looks";
import { STAGE_LOOKS } from "./leaf-looks";
import { artOf } from "./outfit-looks";

const MOVES: readonly HeroMove[] = ["swing", "whirlwind", "dash", "parry", "skySword"];
const WORDS: readonly UsualWord[] = ["drinkKey", "drinkButton", "chatKey", "sprint"];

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

function showMove(move: string, { name, icon }: ButtonLook): void {
  showTexts(findAll("data-move-name", move), name);
  showPictures(findAll("data-move-icon", move), icon);
}

/** The pictures of every stage, already here, so no button is empty while he changes. */
function loadStages(): HTMLImageElement[] {
  return Object.values(STAGE_LOOKS).flatMap(({ moves }) =>
    Object.values(moves).map(({ icon }) => {
      const picture = new Image();

      picture.src = icon;

      return picture;
    }),
  );
}

/** Who changes in the middle of a fight changes what the buttons say. Before it, he has his katana. */
function createStageDress(): (stage: LeafStage) => void {
  let worn: LeafStage | null = null;
  let pictures: readonly HTMLImageElement[] = [];

  return (stage) => {
    if (stage === worn) {
      return;
    }

    if (pictures.length === 0) {
      pictures = loadStages();
    }

    worn = stage;

    for (const [move, look] of Object.entries(STAGE_LOOKS[stage].moves)) {
      showMove(move, look);
    }
  };
}

/** What a page dresses with. */
export interface Dressed {
  readonly hero: HeroKind;
  readonly outfit: OutfitName | null;
  /** What the blade of the swordsman of the leaves is now. */
  readonly stage?: LeafStage;
}

/**
 * Puts the face, the names, the color and the pictures of a hero in the page. `data-move-name`,
 * `data-move-about` and `data-move-icon` say which move a part is about, `data-word` which word it
 * tells, and `data-hero` keeps a part for some heroes, with a space between them.
 */
export function createDress(): (dressed: Dressed) => void {
  const power = findPart("power");
  let worn: HeroKind | null = null;
  let drawn = "";
  let showStage = createStageDress();

  function wear(hero: HeroKind): void {
    worn = hero;
    showStage = createStageDress(); // the buttons were of somebody else

    const { role, about, portrait, color, moves, more = {}, words = {} } = HERO_LOOKS[hero];

    document.documentElement.style.setProperty("--hero", color);
    showPictures(findAll("data-hero-face"), portrait);
    showTexts(findAll("data-hero-role"), role);
    showTexts(findAll("data-hero-about"), about);
    power.ariaLabel = `Força do golpe ${moves.skySword.name}`;

    for (const move of MOVES) {
      showMove(move, moves[move]);
      showTexts(findAll("data-move-about", move), moves[move].about);
    }

    for (const [move, look] of Object.entries(more)) {
      showMove(move, look);
    }

    for (const word of WORDS) {
      showTexts(findAll("data-word", word), words[word] ?? USUAL_WORDS[word]);
    }

    for (const part of document.querySelectorAll<HTMLElement>("[data-hero]")) {
      part.hidden = !(part.dataset["hero"] ?? "").split(" ").includes(hero);
    }
  }

  return ({ hero, outfit, stage = "katana" }) => {
    const art = artOf(hero, outfit);

    if (art !== drawn) {
      drawn = art;
      showPictures(findAll("data-hero-art"), art);
    }

    if (hero !== worn) {
      wear(hero);
    }

    if (hero === "leafSwordsman") {
      showStage(stage);
    }
  };
}
