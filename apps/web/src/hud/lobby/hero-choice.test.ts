import { expect, test } from "bun:test";

import { readHero } from "./hero-choice";

test.each([
  ["hunter", "hunter"],
  ["iceArcher", "iceArcher"],
  ["swordswoman", "swordswoman"],
  [null, "swordswoman"],
  ["", "swordswoman"],
  ["king", "swordswoman"],
] as const)("the saved text %p opens the page with the %s", (text, hero) => {
  expect(readHero(text)).toBe(hero);
});
