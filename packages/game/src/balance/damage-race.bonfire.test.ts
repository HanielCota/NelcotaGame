import { expect, test } from "bun:test";

import { NO_LEVELS } from "../combat/upgrades";
import { damagePerSecond } from "./damage-race";

const OTHERS = ["swordswoman", "iceArcher", "vampireMaid"] as const;

/** Below this, a pair with her would be slower than one person alone, because bosses grow with the group. */
const LEAST_SHARE = 0.65;

test("who cares for the others hurts less than they do, but enough for a pair to be worth it", () => {
  const race = { seconds: 30, levels: NO_LEVELS, taken: [] };
  const mage = damagePerSecond({ hero: "bonfireMage", ...race });
  const others = OTHERS.map((hero) => damagePerSecond({ hero, ...race }));
  const usual = others.reduce((sum, damage) => sum + damage, 0) / others.length;

  expect(mage).toBeLessThan(usual);
  expect(mage / usual).toBeGreaterThan(LEAST_SHARE);
});
