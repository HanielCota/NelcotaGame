import { expect, test } from "bun:test";

import { heightAt, terrainAt } from "@nelcota/game";

import { metersToShore, WATER_LEVEL_METERS } from "./water-level";

test("the shore is where the ground goes under the surface, on sand and on mud", () => {
  for (const soil of [-1, 0, 0.5, 1]) {
    for (let water = -3; water <= 1; water += 0.05) {
      const isUnder = heightAt({ water, soil }) < WATER_LEVEL_METERS;

      expect(metersToShore({ water, soil }) < 0).toBe(isUnder);
    }
  }
});

test("the middle of the lagoon is far from the shore, and the land is outside it", () => {
  expect(metersToShore(terrainAt(-31, 6))).toBeLessThan(-3);
  expect(metersToShore({ water: 2, soil: 0 })).toBeGreaterThan(2);
});
