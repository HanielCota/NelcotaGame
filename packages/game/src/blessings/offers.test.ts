import { describe, expect, test } from "bun:test";

import { createChance } from "../geometry/chance";
import {
  type Blessing,
  BLESSING_PAIRS,
  BLESSINGS,
  type Gifts,
  levelIn,
  NO_GIFTS,
  TOP_BLESSING,
} from "./blessings";
import { giveChoices, OFFER_SIZE, takeBlessing } from "./offers";

const SEEDS = Array.from({ length: 60 }, (_, seed) => seed);
/** One side of each pair, as strong as it gets. */
const ALL = BLESSING_PAIRS.flatMap(([side]) => Array.from({ length: TOP_BLESSING }, () => side));

function partnerOf(blessing: Blessing): Blessing | undefined {
  return BLESSING_PAIRS.flatMap(([one, other]) => {
    if (one === blessing) {
      return [other];
    }

    return other === blessing ? [one] : [];
  }).at(0);
}

/** Every state of somebody who always takes one of the offered ones, until nothing is left. */
function playThrough(seed: number): Gifts[] {
  const chance = createChance(seed);
  const lived: Gifts[] = [giveChoices(NO_GIFTS, 1, chance)];

  for (let last = lived.at(-1); last !== undefined && last.offer.length > 0; last = lived.at(-1)) {
    const picked = last.offer[Math.floor(chance() * last.offer.length)] ?? "fury";

    lived.push(giveChoices(takeBlessing(last, picked, chance), 1, chance));
  }

  return lived;
}

/** How many there are to choose from: one alone only when nothing else may get stronger. */
function mostOffered({ taken }: Gifts): number {
  const levels = BLESSINGS.map((one) => levelIn({ taken }, one));
  const isPairNew = BLESSING_PAIRS.some((pair) => pair.every((side) => !taken.includes(side)));
  const growing = levels.filter((level) => level > 0 && level < TOP_BLESSING).length;

  return isPairNew ? OFFER_SIZE : Math.min(OFFER_SIZE, growing);
}

/** A new pair, or only what somebody already has. */
function isRealChoice({ taken, offer }: Gifts): boolean {
  const [first, second] = offer;

  return (
    offer.every((one) => taken.includes(one)) ||
    (first !== undefined && partnerOf(first) === second)
  );
}

describe("the offer of blessings", () => {
  test.each(SEEDS)("always has two until the last levels, with the seed %p", (seed) => {
    const lived = playThrough(seed);

    expect(lived.map(({ offer }) => new Set(offer).size)).toEqual(lived.map(mostOffered));
    expect(lived.at(-1)?.taken).toHaveLength(BLESSING_PAIRS.length * TOP_BLESSING);
  });

  test.each(SEEDS)(
    "never has the other side of a pair that was taken, with the seed %p",
    (seed) => {
      for (const { taken, offer } of playThrough(seed)) {
        const closed = taken.map(partnerOf);

        expect(offer.filter((one) => closed.includes(one))).toEqual([]);
      }
    },
  );

  test.each(SEEDS)("is a new pair or two that somebody has, with the seed %p", (seed) => {
    expect(playThrough(seed).filter((gifts) => !isRealChoice(gifts))).toEqual([]);
  });

  test("never changes under who is still reading it", () => {
    const chance = createChance(1);
    const first = giveChoices(NO_GIFTS, 1, chance);

    expect(giveChoices(first, 1, chance)).toEqual({ ...first, owed: 1 });
  });

  test("gives place to the next one that was waiting", () => {
    const chance = createChance(1);
    const { offer } = giveChoices(NO_GIFTS, 2, chance);
    const [first = "fury"] = offer;
    const after = takeBlessing({ taken: [], offer, owed: 1 }, first, chance);

    expect(after.taken).toEqual([first]);
    expect(after.offer).toHaveLength(OFFER_SIZE);
    expect(after.owed).toBe(0);
  });

  test("has only what may still get stronger", () => {
    const taken = ALL.slice(0, -1);

    expect(giveChoices({ taken, offer: [], owed: 0 }, 1, createChance(1)).offer).toEqual(
      ALL.slice(-1),
    );
  });

  test("does not come to who has everything, and nothing is left waiting", () => {
    const gifts = { taken: ALL, offer: [], owed: 0 };

    expect(giveChoices(gifts, 3, createChance(1))).toEqual(gifts);
  });

  test("ignores what is not in it", () => {
    const gifts = { taken: [], offer: ["fury", "bark"], owed: 1 } as const;

    expect(takeBlessing(gifts, "thunder", createChance(1))).toBe(gifts);
    expect(takeBlessing(NO_GIFTS, "fury", createChance(1))).toBe(NO_GIFTS);
  });
});

test("each blessing is in one pair only", () => {
  expect(new Set(BLESSINGS).size).toBe(BLESSING_PAIRS.length * 2);
});
