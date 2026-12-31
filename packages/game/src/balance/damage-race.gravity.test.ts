import { expect, test } from "bun:test";

import { NO_LEVELS } from "../combat/upgrades";
import { damagePerSecond } from "./damage-race";

const OTHERS = ["swordswoman", "iceArcher", "vampireMaid", "eclipseMage", "bonfireMage"] as const;

/** He is the strongest on purpose, but a match with him still has to be a fight. */
const LEAST_SHARE = 1.3;
const MOST_SHARE = 2;

test("the gravity mage is stronger than everybody else, without ending the game", () => {
  const race = { seconds: 30, levels: NO_LEVELS, taken: [] };
  const mage = damagePerSecond({ hero: "gravityMage", ...race });
  const strongest = Math.max(...OTHERS.map((hero) => damagePerSecond({ hero, ...race })));

  expect(mage / strongest).toBeGreaterThan(LEAST_SHARE);
  expect(mage / strongest).toBeLessThan(MOST_SHARE);
});
