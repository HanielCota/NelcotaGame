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

test("grass keeps the space between two slabs", () => {
  for (const { inner, from, to } of SLABS) {
    const angle = (from + to) / 2;
    const reach = inner + 0.05;

    expect(
      isPaved(STONE_CIRCLE.x + Math.cos(angle) * reach, STONE_CIRCLE.z + Math.sin(angle) * reach),
    ).toBe(false);
  }
});
