import { expect, test } from "bun:test";

import { stepTo } from "./shooting-legs";

const QUARTER = Math.PI / 2;

test.each([
  ["ahead", 0, 0, 1],
  ["to the right", -QUARTER, -QUARTER, 1],
  ["to the left", QUARTER, -QUARTER, -1],
  ["backwards", Math.PI, 0, -1],
])("who shoots and walks %s never twists the body too much", (_, side, hips, way) => {
  const step = stepTo(side);

  expect(step.side).toBeCloseTo(hips);
  expect(step.way).toBe(way);
});
