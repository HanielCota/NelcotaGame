import { describe, expect, test } from "bun:test";

import type { Hope } from "@nelcota/game";

import {
  describeFall,
  describeHelp,
  describeHope,
  describeRescue,
  type Fall,
} from "./rebirth-text";

const HOPE: Hope = {
  rebirthsLeft: 3,
  haul: null,
  vigil: null,
  canBossesHeal: true,
  isLost: false,
  losses: 0,
};
const FALL: Fall = {
  stage: "taken",
  hope: HOPE,
  hero: "swordswoman",
  rebirths: 0,
  sapped: 0,
  isAlone: false,
};

describe("who plays alone", () => {
  test.each([
    [0, 3, "90 de vida: 10 ficam perdidos", "sobram 2 renascimentos"],
    [1, 2, "80 de vida: 20 ficam perdidos", "sobra 1 renascimento"],
    [2, 1, "70 de vida: 30 ficam perdidos", "não sobra nenhum renascimento"],
  ])("after %d rebirths, with %d left, knows the price", (rebirths, rebirthsLeft, price, left) => {
    const hope = { ...HOPE, rebirthsLeft };
    const { text } = describeFall({ ...FALL, rebirths, hope, isAlone: true });

    expect(text).toContain(price);
    expect(text).toContain(left);
  });

  test("the mage loses the same from a smaller health", () => {
    expect(describeFall({ ...FALL, hero: "eclipseMage", isAlone: true }).text).toContain(
      "65 de vida: 10 ficam perdidos",
    );
  });
});

describe("who waits for a friend", () => {
  const wait = (fall: Partial<Fall>, hope: Partial<Hope> = {}): string =>
    describeFall({ ...FALL, ...fall, hope: { ...HOPE, ...hope } }).text;

  test("knows where the cats are, and what the friend has to do", () => {
    expect(wait({ stage: "waiting" })).toContain("já voltam para buscar você");
    expect(wait({ stage: "taken" })).toContain("levando você para a fogueira");
    expect(wait({ stage: "lying" })).toBe(
      "Para você levantar, um amigo precisa ficar 5 segundos ao seu lado, na fogueira da vila.",
    );
    expect(wait({ stage: "helped" })).toBe("Um amigo está ao seu lado.");
  });

  test("knows when there is no hope and when the phase is over", () => {
    expect(wait({}, { rebirthsLeft: 0 })).toStartWith("Os renascimentos acabaram.");
    expect(wait({}, { rebirthsLeft: 0, isLost: true })).toStartWith("Ela recomeça do zero");
  });
});

test("who stands knows who fell, where to go and for how long", () => {
  const rescue = { names: ["Bia"], lying: "Bia", meters: 12.4, vigilSteps: 0 };

  expect(describeRescue(rescue)).toBe("Bia caiu");
  expect(describeRescue({ names: ["Bia", "Caio"] })).toBe("Seus amigos caíram");
  expect(describeHelp(rescue)).toBe("Vá até a fogueira da vila: 12 m");
  expect(describeHelp({ ...rescue, meters: 1 })).toBe("Fique ao lado de Bia, sem levar dano: 5 s");
  expect(describeHelp({ ...rescue, meters: 0, vigilSteps: 299 })).toEndWith("1 s");
  expect(describeHelp({ ...rescue, lying: null, meters: 4 })).toContain("os gatos estão trazendo");
});

test("in the last phase everybody comes back by the fire, and only the fight starts again", () => {
  const lost = { ...HOPE, rebirthsLeft: 0, isLost: true };
  const fall = { ...FALL, inFinale: true, isAlone: true } as const;

  expect(describeFall({ ...fall, hope: HOPE }).text).toContain("fogueira, na beira da arena");
  expect(describeFall({ ...fall, hope: lost }).text).toContain("as castanhas continuam");
  expect(
    describeHelp({ inFinale: true, lying: null, names: ["Bia"], meters: 8, vigilSteps: 0 }),
  ).toBe("Vá até a fogueira, na beira da arena: 8 m");
});

test("the suns say their number", () => {
  expect([3, 1, 0].map(describeHope)).toEqual([
    "Sobram 3 renascimentos nesta fase",
    "Sobra 1 renascimento nesta fase",
    "Nenhum renascimento sobrando nesta fase",
  ]);
});
