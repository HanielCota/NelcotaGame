import { expect, test } from "bun:test";

import { FINALE, FINALE_ALTAR, metersBetween, stepsIn } from "@nelcota/game";

import type { ShownFinale } from "../shown-fight";
import {
  birdAtTree,
  BLOOM,
  catAtTree,
  chestnutInAltar,
  lightOfHole,
  seedAt,
  treeSizeAt,
} from "./altar-path";

const HOLES = [0, 1, 2, 3, 4] as const;

function at(stage: ShownFinale["stage"], seconds: number): ShownFinale {
  return { stage, steps: stepsIn(seconds), seconds };
}

function here<T>(place: T | null): T {
  if (place === null) {
    throw new Error("Nobody is here now.");
  }

  return place;
}

const lit = (finale: ShownFinale): number[] =>
  HOLES.map((index) => Math.round(lightOfHole(index, finale)));

test("each chestnut falls into its hole and lights one more color", () => {
  const second = at("altar", FINALE.fitSeconds * 2 + 0.3);

  expect(HOLES.map((index) => chestnutInAltar(index, at("altar", 0)))).toEqual(
    HOLES.map(() => null),
  );
  expect(lit(second)).toEqual([1, 1, 0, 0, 0]);
  expect(chestnutInAltar(3, second)).toBeNull();
  expect(lit(at("altar", FINALE.fitSeconds * 5 + 0.3))).toEqual([1, 1, 1, 1, 1]);
});

test("everything goes out when he wakes up, and the chestnuts stay in their places", () => {
  const dark = at("waking", 0.5);

  expect(lit(dark)).toEqual([0, 0, 0, 0, 0]);
  expect(HOLES.map((index) => chestnutInAltar(index, dark)?.size)).toEqual([1, 1, 1, 1, 1]);
});

test("his seed waits over the altar exactly when somebody may plant it", () => {
  const seed = seedAt(at("seed", FINALE.shrinkSeconds));

  expect(seedAt(at("seed", 1))).toBeNull();
  expect(metersBetween(here(seed), FINALE_ALTAR)).toBe(0);
  expect(seedAt(at("bloom", BLOOM.planted + 0.1))).toBeNull();
});

test("the tree is whole, with everybody around it, well before the results", () => {
  const end = FINALE.bloomSeconds - 3;

  expect(treeSizeAt(0.5)).toBe(0);
  expect(treeSizeAt(end)).toBeCloseTo(1);
  expect(birdAtTree(1)).toBeNull();
  expect(metersBetween(here(birdAtTree(end)), FINALE_ALTAR)).toBeLessThan(6);

  const cat = here(catAtTree(end, "black"));

  expect(metersBetween(cat, FINALE_ALTAR)).toBeGreaterThan(FINALE.trunkRadius);
});
