import { expect, test } from "bun:test";

import { BLESSINGS, TOP_BLESSING } from "@nelcota/game";

import { BLESSING_TEXTS, nameOfLevel } from "./blessing-texts";

test.each(BLESSINGS)(
  "each level of %p says a different number, without broken ones",
  (blessing) => {
    const { describe, measure } = BLESSING_TEXTS[blessing];
    const texts = Array.from({ length: TOP_BLESSING }, (_, index) => describe(index + 1));

    const measures = Array.from({ length: TOP_BLESSING }, (_, index) => measure(index + 1));

    expect(new Set(texts).size).toBe(TOP_BLESSING);
    expect(new Set(measures).size).toBe(TOP_BLESSING);
    expect([...texts, ...measures].join(" ")).not.toMatch(/NaN|undefined|\d\.\d/);
  },
);

test("the numbers are the ones of the rules", () => {
  expect(BLESSING_TEXTS.embers.describe(1)).toBe(
    "Seus golpes queimam: 2 de dano por segundo, por 3 s",
  );
  expect(BLESSING_TEXTS.thunder.describe(2)).toBe(
    "A cada 10 acertos, um raio causa 16 de dano em volta",
  );
  expect(BLESSING_TEXTS.jerkin.describe(TOP_BLESSING)).toBe("Segura um golpe inteiro a cada 50 s");
});

test("the first level is new and the last one is the most", () => {
  expect([1, 2, 5].map(nameOfLevel)).toEqual(["Nova", "Nível 2", "Nível 5, o máximo"]);
});
