import { expect, test } from "bun:test";

import { SEASONS } from "../drawing/season";
import { LIGHT_IS_BACK_AT, type Setting, weatherOf } from "./weather";

function lightOf(changed: Partial<Setting>) {
  return weatherOf({ phase: 1, restSeconds: null, finale: null, part: 1, ...changed }).season;
}

test("the day passes in front of everybody, after the chestnut shines, only in the same map", () => {
  expect(lightOf({ phase: 1 })).toBe(SEASONS[1]);
  expect(lightOf({ phase: 1, restSeconds: 1 })).toBe(SEASONS[1]);
  expect(lightOf({ phase: 1, restSeconds: 3 })).toBe(SEASONS[2]);
  expect(lightOf({ phase: 2, restSeconds: 3 })).toBe(SEASONS[3]);
  expect(lightOf({ phase: 3, restSeconds: 3 })).toBe(SEASONS[3]);
  expect(lightOf({ phase: 5, restSeconds: 3 })).toBe(SEASONS[5]);
});

test("the light goes out when he wakes up, and comes back with him", () => {
  const waking = (seconds: number): number =>
    lightOf({ phase: 6, finale: { stage: "waking", steps: 0, seconds } }).sunStrength;

  expect(waking(1)).toBeLessThan(0.1);
  expect(waking(LIGHT_IS_BACK_AT)).toBeGreaterThan(1);
});

test("each part of the fight has a color of its own", () => {
  const finale = { stage: "fight", steps: 0, seconds: 0 } as const;
  const suns = ([1, 2, 3] as const).map((part) => lightOf({ phase: 6, finale, part }).sun);

  expect(new Set(suns).size).toBe(3);
});
