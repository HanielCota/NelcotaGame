import {
  hasStaminaFor,
  hasUseFor,
  HERO_STATS,
  isAbleTo,
  type Player,
  STEP_SECONDS,
  type Want,
} from "@nelcota/game";

import { createFormSign } from "./form-sign";
import { findButton, findPart, setText } from "./page";

/** The button calls the eye once, when its skill is ready again. */
const HOP = [{ scale: 1 }, { scale: 1.16, offset: 0.35 }, { scale: 1 }];
const HOP_MS = 380;

/** A wait shorter than this is over before anybody reads it. The roll would never stop hopping. */
const LONG_WAIT_SECONDS = 2;

const SECONDS = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

type Readiness = Pick<
  Player,
  "hero" | "waits" | "power" | "drinks" | "stamina" | "ailment" | "form" | "storm"
>;

interface SkillState {
  /** How much of the skill is ready, from 0 to 1. */
  share: number;
  /** What is still missing, in seconds or in power. */
  text: string;
  /** Whether the person waited enough for the end to be news. */
  isNews: boolean;
}

/** One skill, whose styles read `--share` and `data-ready`. */
class SkillButton {
  private readonly button: HTMLElement;
  private readonly missing: HTMLElement;
  private isReady = true;
  private isTired = false;
  private text = "";

  constructor(button: HTMLElement) {
    const missing = button.querySelector(".missing");

    if (!(missing instanceof HTMLElement)) {
      throw new Error(`The button "${button.id}" has no place for what is missing.`);
    }

    this.button = button;
    this.missing = missing;
  }

  /** The wait may be over, but there is not enough stamina, or the body cannot do it now. */
  tire(isTired: boolean): void {
    if (isTired === this.isTired) {
      return;
    }

    this.isTired = isTired;
    this.button.dataset["tired"] = String(isTired);
    this.tellReadiness();
  }

  show({ share, text, isNews }: SkillState): void {
    const isReady = share >= 1;

    if (text !== this.text) {
      this.text = text;
      this.missing.textContent = text;
    }

    if (!isReady) {
      this.button.style.setProperty("--share", share.toFixed(3));
    }

    if (isReady === this.isReady) {
      return;
    }

    this.isReady = isReady;
    this.button.style.setProperty("--share", share.toFixed(3));
    this.button.dataset["ready"] = String(isReady);
    this.tellReadiness();

    if (isReady && isNews && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.button.animate(HOP, { duration: HOP_MS, easing: "ease-out" });
    }
  }

  private tellReadiness(): void {
    this.button.setAttribute("aria-disabled", String(!this.isReady || this.isTired));
  }
}

/** Reads a wait. Its whole size is only known at its start: a guard that worked waits less. */
function readWait(): (steps: number) => SkillState {
  let whole = 1;
  let last = 0;

  return (steps) => {
    whole = steps > last ? steps : whole;
    last = steps;

    const isNews = whole * STEP_SECONDS >= LONG_WAIT_SECONDS;

    return {
      share: 1 - steps / whole,
      text: steps === 0 || !isNews ? "" : SECONDS.format(steps * STEP_SECONDS),
      isNews,
    };
  };
}

function readPower({ power, hero }: Pick<Player, "power" | "hero">): SkillState {
  const share = power / HERO_STATS[hero].power;

  return { share, text: share >= 1 ? "" : `${Math.floor(share * 100)}%`, isNews: true };
}

/** If the button would do nothing now, even with its wait over. */
function isUseless(
  player: Readiness,
  skill: Exclude<Want, "skySword" | "drink" | "swing">,
): boolean {
  // What is already in the hand was paid by the press that called it.
  const isPaid = skill === "dash" && player.storm !== null && player.storm.topSteps !== null;

  return (
    !(isPaid || hasStaminaFor(player, skill)) ||
    !isAbleTo(player, skill) ||
    !hasUseFor(player, skill)
  );
}

/** The drinks of the bag. Without any there is no button. */
function createDrinkButton(button: HTMLElement): (steps: number, drinks: number) => void {
  const face = new SkillButton(button);
  const read = readWait();
  const count = findPart("drink-count");
  let shown = -1;

  return (steps, drinks) => {
    face.show(read(steps));

    if (drinks !== shown) {
      shown = drinks;
      button.hidden = drinks === 0;
      count.textContent = String(drinks);
    }
  };
}

/** Shows on each button how much its skill still asks for. */
export function createSkillBar(): (player: Readiness, bombs: number) => void {
  const waiting = (["dodge", "whirlwind", "dash", "parry", "form", "clones"] as const).map(
    (skill) => ({
      skill,
      button: new SkillButton(findButton(skill)),
      read: readWait(),
    }),
  );
  const skySword = new SkillButton(findButton("skySword"));
  const bomb = new SkillButton(findButton("bomb"));
  const count = findPart("bomb-count");

  const showForm = createFormSign();
  const showDrinks = createDrinkButton(findButton("drink"));

  return (player, bombs) => {
    const { hero, waits, power, drinks } = player;

    for (const { skill, button, read } of waiting) {
      button.show(read(waits[skill]));
      button.tire(isUseless(player, skill));
    }

    skySword.show(readPower({ power, hero }));
    skySword.tire(!isAbleTo(player, "skySword"));
    showDrinks(waits.drink, drinks);
    showForm(player);
    bomb.tire(!isAbleTo(player, "bomb"));
    setText(count, String(bombs));
    count.hidden = bombs === 0;
  };
}
