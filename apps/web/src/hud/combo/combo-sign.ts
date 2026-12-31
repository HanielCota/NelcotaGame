import { findPart, setShare, setText } from "../page";
import type { Combo } from "./count-combo";

/** One hit alone is not a combo yet. */
const FEWEST_HITS = 2;

/** The number jumps with each hit. */
const JUMP = [{ scale: 1.35 }, { scale: 1 }];
const JUMP_MS = 180;

/** From how many hits on it has each color, the strongest first. */
const RARITIES = [
  { from: 50, rarity: "legendary" },
  { from: 30, rarity: "epic" },
  { from: 15, rarity: "rare" },
  { from: 5, rarity: "uncommon" },
] as const;

type Rarity = (typeof RARITIES)[number]["rarity"] | "common";

export function rarityOf(hits: number): Rarity {
  return RARITIES.find(({ from }) => hits >= from)?.rarity ?? "common";
}

/** The hits in a row, and a bar with the time that is left for the next one. */
export function createComboSign(): (combo: Combo) => void {
  const sign = findPart("combo");
  const number = findPart("combo-hits");
  let shown = 0;

  return ({ hits, share }) => {
    if (hits >= FEWEST_HITS) {
      setShare(sign, share);
    }

    if (hits === shown) {
      return;
    }

    const isMore = hits > shown;

    shown = hits;
    sign.hidden = hits < FEWEST_HITS;

    // The last number stays while the sign fades.
    if (sign.hidden) {
      return;
    }

    setText(number, String(hits));
    sign.dataset["rarity"] = rarityOf(hits);

    if (isMore && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      number.animate(JUMP, { duration: JUMP_MS, easing: "ease-out" });
    }
  };
}
