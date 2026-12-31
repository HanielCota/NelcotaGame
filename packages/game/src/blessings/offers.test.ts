import { describe, expect, test } from "bun:test";

import { createChance } from "../geometry/chance";
import { BLESSINGS, NO_GIFTS, TOP_BLESSING } from "./blessings";
import { giveChoices, OFFER_SIZE, takeBlessing } from "./offers";

const ALL = BLESSINGS.flatMap((blessing) => Array.from({ length: TOP_BLESSING }, () => blessing));

describe("the offer of blessings", () => {
  test.each([1, 2, 3, 4, 5])("has different ones, whatever the seed %p", (seed) => {
    const { offer, owed } = giveChoices(NO_GIFTS, 1, createChance(seed));

    expect(new Set(offer).size).toBe(OFFER_SIZE);
    expect(owed).toBe(0);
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
      BLESSINGS.slice(-1),
    );
  });

  test("does not come to who has everything, and nothing is left waiting", () => {
    const gifts = { taken: ALL, offer: [], owed: 0 };

    expect(giveChoices(gifts, 3, createChance(1))).toEqual(gifts);
  });

  test("ignores what is not in it", () => {
    const gifts = { taken: [], offer: ["fury", "luck", "sap"], owed: 1 } as const;

    expect(takeBlessing(gifts, "thunder", createChance(1))).toBe(gifts);
    expect(takeBlessing(NO_GIFTS, "fury", createChance(1))).toBe(NO_GIFTS);
  });
});
