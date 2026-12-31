import { type Blessing, BLESSINGS, type Gifts, levelIn, TOP_BLESSING } from "./blessings";

/** How many somebody chooses from. */
export const OFFER_SIZE = 3;

type Chance = () => number;

/** Different ones, and never one that is already as strong as it gets. */
function drawOffer(gifts: Gifts, chance: Chance): Blessing[] {
  const left = BLESSINGS.filter((blessing) => levelIn(gifts, blessing) < TOP_BLESSING);

  return Array.from({ length: Math.min(OFFER_SIZE, left.length) }, () =>
    left.splice(Math.floor(chance() * left.length), 1),
  ).flat();
}

/** Shows the next choice when nothing is being chosen. */
function openNext(gifts: Gifts, chance: Chance): Gifts {
  if (gifts.offer.length > 0 || gifts.owed === 0) {
    return gifts;
  }

  const offer = drawOffer(gifts, chance);

  // Who has everything has nothing left to choose.
  return { ...gifts, offer, owed: offer.length === 0 ? 0 : gifts.owed - 1 };
}

/** Somebody may choose this many times more. */
export function giveChoices(gifts: Gifts, choices: number, chance: Chance): Gifts {
  return openNext({ ...gifts, owed: gifts.owed + choices }, chance);
}

/** The same gifts when this one was not offered. */
export function takeBlessing(gifts: Gifts, blessing: Blessing, chance: Chance): Gifts {
  if (!gifts.offer.includes(blessing)) {
    return gifts;
  }

  return openNext({ ...gifts, taken: [...gifts.taken, blessing], offer: [] }, chance);
}
