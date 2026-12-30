import { expect, test } from "bun:test";

import { STONE_CIRCLE } from "./places";
import { isPaved, SLABS } from "./stone-circle";

test("the middle of every slab is paved, and the ground outside the circle is not", () => {
  for (const { inner, outer, from, to } of SLABS) {
    const reach = (inner + outer) / 2;
    const angle = (from + to) / 2;

    expect(
      isPaved(STONE_CIRCLE.x + Math.cos(angle) * reach, STONE_CIRCLE.z + Math.sin(angle) * reach),
    ).toBe(true);
  }

  expect(isPaved(STONE_CIRCLE.x, STONE_CIRCLE.z)).toBe(true);
  expect(isPaved(STONE_CIRCLE.x + STONE_CIRCLE.radiusX + 0.1, STONE_CIRCLE.z)).toBe(false);
});

test("the four ways to the middle keep all of their slabs", () => {
  const steps = Array.from({ length: 24 }, (_, index) => 2 + index * 0.45);
  const ways = [0, 1, 2, 3].map((quarter) => {
    const turn = (quarter * Math.PI) / 2;

    return steps.filter((reach) =>
      [-0.7, 0, 0.7].some((aside) =>
        isPaved(
          STONE_CIRCLE.x + Math.cos(turn) * reach - Math.sin(turn) * aside,
          STONE_CIRCLE.z + Math.sin(turn) * reach + Math.cos(turn) * aside,
        ),
      ),
    ).length;
  });

  expect(Math.min(...ways)).toBeGreaterThan(steps.length * 0.7);
});

test("grass keeps the space between two slabs", () => {
  for (const { inner, from, to } of SLABS) {
    const angle = (from + to) / 2;
    const reach = inner + 0.05;

    expect(
      isPaved(STONE_CIRCLE.x + Math.cos(angle) * reach, STONE_CIRCLE.z + Math.sin(angle) * reach),
    ).toBe(false);
  }
});
