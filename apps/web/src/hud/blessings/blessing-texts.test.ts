import { expect, test } from "bun:test";

import { BLESSINGS, TOP_BLESSING } from "@nelcota/game";

import { BLESSING_TEXTS, nameOfLevel } from "./blessing-texts";

test.each(BLESSINGS)(
  "each level of %p says a different number, without broken ones",
  (blessing) => {
    const { describe } = BLESSING_TEXTS[blessing];
    const texts = Array.from({ length: TOP_BLESSING }, (_, index) => describe(index + 1));

    expect(new Set(texts).size).toBe(TOP_BLESSING);
    expect(texts.join(" ")).not.toMatch(/NaN|undefined|\d\.\d/);
  },
);

test("the numbers are the ones of the rules", () => {
  expect(BLESSING_TEXTS.embers.describe(1)).toBe(
    "Seus golpes queimam: 8 de dano por segundo, por 3 s",
  );
  expect(BLESSING_TEXTS.thunder.describe(2)).toBe(
    "A cada 6 acertos, um raio causa 50 de dano em volta",
  );
});

test("the first level is new and the last one is the most", () => {
  expect([1, 2, 3].map(nameOfLevel)).toEqual(["Nova", "Nível 2", "Nível 3, o máximo"]);
});
