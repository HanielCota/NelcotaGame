import { describe, expect, test } from "bun:test";

import type { Blessing } from "../blessings/blessings";
import { damagePerSecond } from "./damage-race";

const OTHERS = ["swordswoman", "iceArcher", "vampireMaid"] as const;

/** She has three quarters of their health, so she has to hurt more than they do. But not too much. */
const LEAST_MORE = 1.15;
const MOST_MORE = 1.3;

const RACES: [string, number, readonly Blessing[]][] = [
  ["with nothing", 30, []],
  ["with nothing", 60, []],
  ["with blessings", 30, ["fury", "haste"]],
  ["with blessings", 60, ["fury", "haste"]],
];

describe("the damage of the mage beside the one of the others", () => {
  test.each(RACES)("%s, for %d seconds", (_, seconds, taken) => {
    const race = { seconds, taken };
    const mage = damagePerSecond({ hero: "eclipseMage", ...race });
    const others = OTHERS.map((hero) => damagePerSecond({ hero, ...race }));
    const usual = others.reduce((sum, damage) => sum + damage, 0) / others.length;

    expect(mage).toBeGreaterThan(Math.max(...others));
    expect(mage / usual).toBeGreaterThanOrEqual(LEAST_MORE);
    expect(mage / usual).toBeLessThanOrEqual(MOST_MORE);
  });
});
