import {
  type Blessing,
  BLESSING_PAIRS,
  BLESSINGS,
  type Gifts,
  levelIn,
  TOP_BLESSING,
} from "./blessings";

/** How many somebody chooses from. */
export const OFFER_SIZE = 2;

type Chance = () => number;

function pickFrom<Item>(items: readonly Item[], chance: Chance): Item | undefined {
  return items[Math.floor(chance() * items.length)];
}

/**
 * Either the two sides of a new pair or two that somebody has and may get stronger, so there is
 * always something to choose between. One comes alone only when nothing else is left.
 */
function drawOffer(gifts: Gifts, chance: Chance): readonly Blessing[] {
  const levelOf = (blessing: Blessing): number => levelIn(gifts, blessing);
  const pairs = BLESSING_PAIRS.filter((pair) => pair.every((side) => levelOf(side) === 0));
  const owned = BLESSINGS.filter((one) => levelOf(one) > 0 && levelOf(one) < TOP_BLESSING);

  if (owned.length < OFFER_SIZE && pairs.length > 0) {
    return pickFrom(pairs, chance) ?? [];
  }

  const drawn = pickFrom([...pairs, ...owned.map((one) => [one] as const)], chance) ?? [];
  const [first, second] = drawn;

  if (first === undefined || second !== undefined) {
    return drawn;
  }

  const other = pickFrom(
    owned.filter((one) => one !== first),
    chance,
  );

  return other === undefined ? [first] : [first, other];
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
