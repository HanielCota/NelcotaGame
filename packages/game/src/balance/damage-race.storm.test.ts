import { expect, test } from "bun:test";

import { NO_LEVELS } from "../combat/upgrades";
import { damagePerSecond } from "./damage-race";

/** Of the swordsman of the leaves. He is stronger on purpose, and has less health than anybody. */
const LEAST_SHARE = 1.3;
const MOST_SHARE = 2;

test("the runner of the storm hurts more than anybody, up to twice the swordsman", () => {
  const race = { seconds: 90, levels: NO_LEVELS, taken: [] };
  const runner = damagePerSecond({ hero: "stormRunner", ...race });
  const swordsman = damagePerSecond({ hero: "leafSwordsman", ...race });

  expect(runner / swordsman).toBeGreaterThan(LEAST_SHARE);
  expect(runner / swordsman).toBeLessThan(MOST_SHARE);
});
