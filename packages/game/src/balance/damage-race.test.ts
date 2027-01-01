import { describe, expect, test } from "bun:test";

import type { Blessing } from "../blessings/blessings";
import { type Levels, NO_LEVELS } from "../combat/upgrades";
import { damagePerSecond } from "./damage-race";

const UPGRADED: Levels = { swing: 3, whirlwind: 3, dash: 3, parry: 3, skySword: 3 };
const OTHERS = ["swordswoman", "iceArcher", "vampireMaid"] as const;

/** She has three quarters of their health, so she has to hurt more than they do. But not too much. */
const LEAST_MORE = 1.1;
const MOST_MORE = 1.3;

/** Who fights up close may hurt a little more than the mage, who does it from far. */
const MOST_UP_CLOSE = 1.15;

/** Two levels of each, which is close to what one level gave before there were five. */
const BLESSED = ["fury", "fury", "haste", "haste"] as const;

const RACES: [string, number, Levels, readonly Blessing[]][] = [
  ["with nothing", 30, NO_LEVELS, []],
  ["with nothing", 60, NO_LEVELS, []],
  ["with upgrades and blessings", 30, UPGRADED, BLESSED],
  ["with upgrades and blessings", 60, UPGRADED, BLESSED],
];

describe("the damage of the mage beside the one of the others", () => {
  test.each(RACES)("%s, for %d seconds", (_, seconds, levels, taken) => {
    const race = { seconds, levels, taken };
    const mage = damagePerSecond({ hero: "eclipseMage", ...race });
    const others = OTHERS.map((hero) => damagePerSecond({ hero, ...race }));
    const usual = others.reduce((sum, damage) => sum + damage, 0) / others.length;

    expect(Math.max(...others) / mage).toBeLessThan(MOST_UP_CLOSE);
    expect(mage / usual).toBeGreaterThanOrEqual(LEAST_MORE);
    expect(mage / usual).toBeLessThanOrEqual(MOST_MORE);
  });
});
