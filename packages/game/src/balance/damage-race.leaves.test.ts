import { expect, test } from "bun:test";

import { NO_LEVELS } from "../combat/upgrades";
import { damagePerSecond } from "./damage-race";

/** Of the engraver, who was the strongest before him. */
const LEAST_SHARE = 1.1;
const MOST_SHARE = 1.6;

/** Long enough for a transformation, and for the time without one. */
test("the swordsman of the leaves is the strongest of all, without ending the game", () => {
  const race = { seconds: 90, levels: NO_LEVELS, taken: [] };
  const swordsman = damagePerSecond({ hero: "leafSwordsman", ...race });
  const engraver = damagePerSecond({ hero: "engraver", ...race });

  expect(swordsman / engraver).toBeGreaterThan(LEAST_SHARE);
  expect(swordsman / engraver).toBeLessThan(MOST_SHARE);
});
