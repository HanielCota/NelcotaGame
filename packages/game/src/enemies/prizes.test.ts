import { expect, test } from "bun:test";

import { PHASES } from "../phase";
import { prizeOf } from "./prizes";
import { ENEMIES } from "./traits";

test("a later phase pays more, always in whole coins", () => {
  expect(PHASES.map((phase) => prizeOf("cashew", phase))).toEqual([2, 4, 6, 8, 10, 12]);
  expect(PHASES.map((phase) => prizeOf("kingCashew", phase))).toEqual([
    100, 200, 300, 400, 500, 600,
  ]);
});

test("every boss is worth more than any fruit, and the king more than any other boss", () => {
  const kinds = [
    "cashew",
    "greenNut",
    "bombCashew",
    "mudCashew",
    "stoneCashew",
    "queenNut",
    "goldCashew",
  ] as const;
  const fruits = kinds.filter((kind) => !ENEMIES[kind].isBoss).map((kind) => prizeOf(kind, 1));
  const bosses = kinds.filter((kind) => ENEMIES[kind].isBoss).map((kind) => prizeOf(kind, 1));

  expect(Math.min(...bosses)).toBeGreaterThan(Math.max(...fruits));
  expect(prizeOf("kingCashew", 1)).toBeGreaterThan(Math.max(...bosses));
});
