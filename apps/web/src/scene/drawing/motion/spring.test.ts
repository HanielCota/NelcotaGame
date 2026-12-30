import { expect, test } from "bun:test";

import { moveSpring, type Spring } from "./spring";

const SOFT = { pull: 90, brake: 0.5 };

function run(spring: Spring, goal: number, pictures: number, seconds: number): number[] {
  return Array.from({ length: pictures }, () => moveSpring(spring, goal, SOFT, seconds));
}

test("it passes the goal a little, comes back and stays there", () => {
  const places = run({ at: 0, speed: 0 }, 1, 240, 1 / 60);

  expect(Math.max(...places)).toBeGreaterThan(1.05);
  expect(Math.max(...places)).toBeLessThan(1.5);
  expect(places.at(-1)).toBeCloseTo(1);
});

test("a slow picture does not make it explode", () => {
  const places = run({ at: 0, speed: 0 }, 1, 40, 0.25);

  expect(Math.max(...places)).toBeLessThan(1.5);
  expect(places.at(-1)).toBeCloseTo(1);
});

test("no time leaves it where it is", () => {
  expect(moveSpring({ at: 0.3, speed: 2 }, 1, SOFT, 0)).toBe(0.3);
});
