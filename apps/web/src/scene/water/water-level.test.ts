import { expect, test } from "bun:test";

import { heightAt, terrainAt } from "@nelcota/game";

import { deepnessOf, metersToShore, WATER_LEVEL_METERS } from "./water-level";

test("the shore is where the ground goes under the surface, on sand and on mud", () => {
  for (const shallow of [0, 0.5, 1]) {
    for (let water = -3; water <= 1; water += 0.05) {
      const isUnder = heightAt({ water, shallow }) < WATER_LEVEL_METERS;

      expect(metersToShore({ water, shallow }) < 0).toBe(isUnder);
    }
  }
});

test("the middle of the lagoon is far from the shore, and the land is outside it", () => {
  expect(metersToShore(terrainAt(-31, 6))).toBeLessThan(-3);
  expect(metersToShore({ water: 2, shallow: 0 })).toBeGreaterThan(2);
});

test("the water that nobody enters looks deep, and the water that people cross does not", () => {
  expect(deepnessOf(terrainAt(1.7, -15.4))).toBe(1);
  expect(deepnessOf(terrainAt(-33.4, -13.4))).toBeLessThan(0.2);
  expect(deepnessOf(terrainAt(-24.2, -19.4))).toBeLessThan(0.2);
});
