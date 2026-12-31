import { expect, test } from "bun:test";

import { rarityOf } from "./combo-sign";

test.each([
  [2, "common"],
  [4, "common"],
  [5, "uncommon"],
  [15, "rare"],
  [30, "epic"],
  [49, "epic"],
  [50, "legendary"],
  [999, "legendary"],
] as const)("a combo of %d hits is %s", (hits, rarity) => {
  expect(rarityOf(hits)).toBe(rarity);
});
