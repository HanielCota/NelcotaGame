import { expect, test } from "bun:test";

import { bossesOf, type BossKind, type Phase, ROSTERS } from "@nelcota/game";

import { describeNews, findNextBoss, type Progress, VICTORY_NEWS } from "./goal-text";

const { minis } = ROSTERS[1];

const nameOf = (boss: string): string => boss;

function after(defeatedBosses: readonly BossKind[], phase: Phase = 1): Progress {
  return { phase, defeatedBosses, losses: 0 };
}

test("the guide starts with the weakest boss and skips who was defeated in any order", () => {
  expect(findNextBoss(after([]))).toBe("queenNut");
  expect(findNextBoss(after(["queenNut", "goldCashew"]))).toBe("mudCashew");
  expect(findNextBoss(after(minis))).toBe("kingCashew");
  expect(findNextBoss(after(bossesOf(1)))).toBeNull();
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
  expect(describeNews(after(minis.slice(1)), after(minis), nameOf)).toBe(
    "kingCashew acordou! Ele espera na Roda de Pedra",
  );
  expect(describeNews(after([]), after([]), nameOf)).toBeNull();
  expect(describeNews(after(minis), after(minis), nameOf)).toBeNull();
});

test("the defeat of the king opens the next phase, and in the last one it is the victory", () => {
  expect(describeNews(after(minis), after(bossesOf(1)), nameOf)).toBe(
    "kingCashew caiu! A Campina do Poente vem aí",
  );
  expect(describeNews(after(bossesOf(1)), after([], 2), nameOf)).toBe("Fase 2: Campina do Poente");
  expect(describeNews(after(ROSTERS[5].minis, 5), after(bossesOf(5), 5), nameOf)).toBe(
    VICTORY_NEWS,
  );
});

test("each phase has its own bosses, and a boss of another one is not waited for", () => {
  expect(findNextBoss(after([], 4))).toBe("queenNut");
  expect(findNextBoss(after(ROSTERS[4].minis, 4))).toBe("coconutKing");
  expect(findNextBoss(after(ROSTERS[5].minis, 5))).toBe("fireSerpent");
});

test("a phase that starts again is told, and not the bosses that came back", () => {
  const before = after(["queenNut", "mudCashew"]);

  expect(describeNews(before, { ...after([]), losses: 1 }, nameOf)).toBe(
    "De novo! Fase 1: Campina do Orvalho",
  );
});
