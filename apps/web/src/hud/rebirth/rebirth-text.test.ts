import { describe, expect, test } from "bun:test";

import type { Hope } from "@nelcota/game";

import {
  describeHelp,
  describeHope,
  describeRescue,
  describeRise,
  describeWait,
} from "./rebirth-text";

const HOPE: Hope = { rebirthsLeft: 3, vigilSteps: 0, isLost: false, losses: 0 };

describe("who plays alone", () => {
  test.each([
    [0, 3, "90 de vida: 10 ficam perdidos", "sobram 2 renascimentos"],
    [1, 2, "80 de vida: 20 ficam perdidos", "sobra 1 renascimento"],
    [2, 1, "70 de vida: 30 ficam perdidos", "não sobra nenhum renascimento"],
  ])("after %d rebirths, with %d left, knows the price", (rebirths, rebirthsLeft, price, left) => {
    const hope = { ...HOPE, rebirthsLeft };
    const text = describeRise({ phase: 1, hero: "swordswoman", rebirths, hope });

    expect(text).toContain(price);
    expect(text).toContain(`${left} nesta fase`);
  });

  test("the mage loses the same from a smaller health", () => {
    expect(describeRise({ phase: 1, hero: "eclipseMage", rebirths: 0, hope: HOPE })).toContain(
      "65 de vida: 10 ficam perdidos",
    );
  });
});

describe("who waits for a friend", () => {
  const wait = (hope: Partial<Hope>): string =>
    describeWait({ phase: 4, hero: "swordswoman", rebirths: 0, hope: { ...HOPE, ...hope } }).text;

  test("knows what the friend has to do, and where", () => {
    expect(wait({})).toBe(
      "Para você voltar, um amigo precisa ficar 5 segundos no altar, no Coqueiral.",
    );
  });

  test("sees when the friend is there, when there is no hope and when the phase is over", () => {
    expect(wait({ vigilSteps: 1 })).toBe("Um amigo já está no altar.");
    expect(wait({ rebirthsLeft: 0 })).toStartWith("Os renascimentos acabaram.");
    expect(wait({ rebirthsLeft: 0, isLost: true })).toStartWith("Ela recomeça do zero");
  });
});

test("who stands knows who fell, where to go and for how long", () => {
  const rescue = { phase: 5, names: ["Bia"], meters: 12.4, vigilSteps: 0 } as const;

  expect(describeRescue(rescue)).toBe("Bia caiu");
  expect(describeRescue({ names: ["Bia", "Caio"] })).toBe("Seus amigos caíram");
  expect(describeHelp(rescue)).toBe("Vá até o altar, no Terreiro de Fogo: 12 m");
  expect(describeHelp({ ...rescue, meters: 0 })).toBe("Fique no altar, sem levar dano: 5 s");
  expect(describeHelp({ ...rescue, meters: 0, vigilSteps: 299 })).toEndWith("1 s");
});

test("in the last phase everybody comes back by the fire, and only the fight starts again", () => {
  const lost = { ...HOPE, rebirthsLeft: 0, isLost: true };
  const fall = { phase: 6, hero: "swordswoman", rebirths: 0 } as const;

  expect(describeRise({ ...fall, hope: HOPE })).toStartWith("Você renasce na fogueira");
  expect(describeWait({ ...fall, hope: lost }).text).toContain("as castanhas continuam");
  expect(describeHelp({ phase: 6, names: ["Bia"], meters: 8, vigilSteps: 0 })).toBe(
    "Vá até a fogueira, na beira da arena: 8 m",
  );
});

test("the suns say their number", () => {
  expect([3, 1, 0].map(describeHope)).toEqual([
    "Sobram 3 renascimentos nesta fase",
    "Sobra 1 renascimento nesta fase",
    "Nenhum renascimento sobrando nesta fase",
  ]);
});
