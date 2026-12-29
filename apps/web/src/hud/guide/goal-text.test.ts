import { expect, test } from "bun:test";

import { BOSSES, MINI_BOSSES } from "@nelcota/game";

import { describeNews, findNextBoss, KING_NEWS, VICTORY_NEWS } from "./goal-text";

const nameOf = (boss: string): string => boss;

test("the guide starts with the weakest boss and skips who was defeated in any order", () => {
  expect(findNextBoss([])).toBe("queenNut");
  expect(findNextBoss(["queenNut", "goldCashew"])).toBe("mudCashew");
  expect(findNextBoss(MINI_BOSSES)).toBe("kingCashew");
  expect(findNextBoss(BOSSES)).toBeNull();
});

test("each defeat tells who fell and how many are missing", () => {
  expect(describeNews([], ["mudCashew"], nameOf)).toBe(
    "mudCashew fora de combate! Faltam 3 chefes",
  );
  expect(
    describeNews(["mudCashew", "queenNut"], ["mudCashew", "queenNut", "goldCashew"], nameOf),
  ).toBe("goldCashew fora de combate! Falta 1 chefe");
});

test("the four defeats call the king, his defeat is the victory, and without a defeat there is nothing to tell", () => {
  expect(describeNews(MINI_BOSSES.slice(1), MINI_BOSSES, nameOf)).toBe(KING_NEWS);
  expect(describeNews(MINI_BOSSES, BOSSES, nameOf)).toBe(VICTORY_NEWS);
  expect(describeNews([], [], nameOf)).toBeNull();
  expect(describeNews(MINI_BOSSES, MINI_BOSSES, nameOf)).toBeNull();
});
