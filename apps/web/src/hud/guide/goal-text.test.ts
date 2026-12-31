import { expect, test } from "bun:test";

import { bossesOf, type BossKind, type Phase, ROSTERS } from "@nelcota/game";

import {
  describeGoal,
  describeNews,
  describeWay,
  findNextGoal,
  type Progress,
  type SunCount,
  VICTORY_NEWS,
} from "./goal-text";

const { minis } = ROSTERS[1];
const FAR_SUN: SunCount = { share: 0, isOnSun: false, missing: [] };

/** Every boss that fell already gave its tree back, unless the test says the opposite. */
function after(
  defeatedBosses: readonly BossKind[],
  phase: Phase = 1,
  changes: Partial<Progress> = {},
): Progress {
  return {
    phase,
    defeatedBosses,
    freedTrees: defeatedBosses.filter((boss) => ROSTERS[phase].minis.includes(boss)),
    sleep: "asleep",
    losses: 0,
    ...changes,
  };
}

test("the guide starts with the weakest boss and skips who was defeated in any order", () => {
  expect(findNextGoal(after([]))).toEqual({ kind: "boss", boss: "queenNut" });
  expect(findNextGoal(after(["queenNut", "goldCashew"]))).toEqual({
    kind: "boss",
    boss: "mudCashew",
  });
  expect(findNextGoal(after(bossesOf(1)))).toBeNull();
});

test("the tree of a boss that fell comes before the next boss", () => {
  const bound = after(["goldCashew"], 1, { freedTrees: [] });

  expect(findNextGoal(bound)).toEqual({ kind: "bark", boss: "goldCashew" });
  expect(describeGoal(bound)).toBe("Quebre a casca da árvore");
  expect(describeWay(bound, 5.4, FAR_SUN)).toBe("Árvore do Caju Dourado: 5 m");
  expect(describeWay(after(["queenNut"], 1, { freedTrees: [] }), 5, FAR_SUN)).toBe(
    "Árvore da Rainha Maturi: 5 m",
  );
});

test("the four trees send to the altar, and the last boss comes only after the ritual", () => {
  expect(findNextGoal(after(minis))).toEqual({ kind: "altar" });
  expect(describeGoal(after(minis))).toBe("Suba no sol do altar");
  expect(findNextGoal(after(minis, 1, { sleep: "waking" }))).toEqual({
    kind: "waking",
    boss: "kingCashew",
  });
  expect(describeGoal(after(minis, 1, { sleep: "waking" }))).toBe("Cajuzão está acordando");
  expect(describeGoal(after(minis, 1, { sleep: "awake" }))).toBe("Fase 1: derrote o Cajuzão");
});

test("the sun tells how long is left, and who would make it faster", () => {
  const ready = after(minis);
  const read = (sun: SunCount): string => describeWay(ready, 12, sun);

  expect(read(FAR_SUN)).toBe("Sol do altar, na Roda de Pedra: 12 m");
  expect(read({ share: 0.2, isOnSun: false, missing: [] })).toBe(
    "Seus amigos já estão no sol: 12 m",
  );
  expect(read({ share: 0.2, isOnSun: true, missing: [] })).toBe("Fique no sol: 4 s");
  expect(read({ share: 0.2, isOnSun: true, missing: ["Bia"] })).toBe(
    "Fique no sol: 12 s. Com Bia é mais rápido",
  );
  expect(read({ share: 0.2, isOnSun: true, missing: ["Bia", "Caio"] })).toBe(
    "Fique no sol: 12 s. Com todos é mais rápido",
  );
});

test("each defeat sends to the tree, and each tree tells how many are missing", () => {
  const defeated = after(["mudCashew"], 1, { freedTrees: [] });
  const three = after(minis.slice(1));

  expect(describeNews(after([]), defeated)).toBe("Caju do Brejo caiu! Quebre a casca");
  expect(describeNews(defeated, after(["mudCashew"]))).toBe("Árvore livre! Faltam 3");
  expect(describeNews(after(minis.slice(2)), { ...three, defeatedBosses: minis.slice(2) })).toBe(
    "Árvore livre! Falta 1",
  );
  expect(describeNews(after(minis, 1, { freedTrees: minis.slice(1) }), after(minis))).toBe(
    "O sol acendeu! Suba no altar",
  );
});

test("the ritual calls the last boss, and without a change there is nothing to tell", () => {
  const waking = after(minis, 1, { sleep: "waking" });
  const awake = after(minis, 1, { sleep: "awake" });

  expect(describeNews(after(minis), waking)).toBe("Cajuzão está acordando!");
  expect(describeNews(waking, awake)).toBe("Cajuzão acordou!");
  expect(describeNews(after([]), after([]))).toBeNull();
  expect(describeNews(awake, awake)).toBeNull();
});

test("the defeat of the king opens the next phase, and in the last one it is the victory", () => {
  expect(describeNews(after(minis), after(bossesOf(1)))).toBe(
    "Cajuzão caiu! A Campina do Poente vem aí",
  );
  expect(describeNews(after(bossesOf(1)), after([], 2))).toBe("Fase 2: Campina do Poente");
  expect(describeNews(after(ROSTERS[5].minis, 5), after(bossesOf(5), 5))).toBe(VICTORY_NEWS);
  expect(describeGoal(after(bossesOf(1)))).toBe("Fase 1 vencida");
});

test("each phase has its own bosses, and a boss of another one is not waited for", () => {
  expect(findNextGoal(after([], 4))).toEqual({ kind: "boss", boss: "queenNut" });
  expect(findNextGoal(after(ROSTERS[4].minis, 4, { sleep: "awake" }))).toEqual({
    kind: "boss",
    boss: "coconutKing",
  });
  expect(findNextGoal(after(ROSTERS[5].minis, 5, { sleep: "awake" }))).toEqual({
    kind: "boss",
    boss: "fireSerpent",
  });
});

test("a phase that starts again is told, and not the bosses and the barks that came back", () => {
  const before = after(["queenNut", "mudCashew"]);

  expect(describeNews(before, after([], 1, { losses: 1 }))).toBe(
    "De novo! Fase 1: Campina do Orvalho",
  );
  expect(findNextGoal(after([], 1, { losses: 1 }))).toEqual({ kind: "boss", boss: "queenNut" });
});
