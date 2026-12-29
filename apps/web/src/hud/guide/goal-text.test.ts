import { expect, test } from "bun:test";

import { BOSSES, type BossKind, MINI_BOSSES, type Phase } from "@nelcota/game";

import { describeNews, findNextBoss, type Progress, VICTORY_NEWS } from "./goal-text";

const nameOf = (boss: string): string => boss;

function after(defeatedBosses: readonly BossKind[], phase: Phase = 1): Progress {
  return { phase, defeatedBosses };
}

test("the guide starts with the weakest boss and skips who was defeated in any order", () => {
  expect(findNextBoss(after([]))).toBe("queenNut");
  expect(findNextBoss(after(["queenNut", "goldCashew"]))).toBe("mudCashew");
  expect(findNextBoss(after(MINI_BOSSES))).toBe("kingCashew");
  expect(findNextBoss(after(BOSSES))).toBeNull();
});

test("each defeat tells who fell and how many are missing", () => {
  const two = after(["mudCashew", "queenNut"]);
  const three = after(["mudCashew", "queenNut", "goldCashew"]);

  expect(describeNews(after([]), after(["mudCashew"]), nameOf)).toBe(
    "mudCashew fora de combate! Faltam 3 chefes",
  );
  expect(describeNews(two, three, nameOf)).toBe("goldCashew fora de combate! Falta 1 chefe");
});

test("the four defeats call the king, and without a defeat there is nothing to tell", () => {
  expect(describeNews(after(MINI_BOSSES.slice(1)), after(MINI_BOSSES), nameOf)).toBe(
    "kingCashew acordou! Ele espera na Roda de Pedra",
  );
  expect(describeNews(after([]), after([]), nameOf)).toBeNull();
  expect(describeNews(after(MINI_BOSSES), after(MINI_BOSSES), nameOf)).toBeNull();
});

test("the defeat of the king opens the next phase, and in the last one it is the victory", () => {
  expect(describeNews(after(MINI_BOSSES), after(BOSSES), nameOf)).toBe(
    "kingCashew caiu! A Campina do Poente vem aí",
  );
  expect(describeNews(after(BOSSES), after([], 2), nameOf)).toBe("Fase 2: Campina do Poente");
  expect(describeNews(after(MINI_BOSSES, 3), after(BOSSES, 3), nameOf)).toBe(VICTORY_NEWS);
});
