import { expect, test } from "bun:test";

import { noiseAt } from "./noise";

/** Landmarks from the original terrain, including coordinates past the permutation period. */
test("terrain noise keeps the same hills across library updates", () => {
  expect(noiseAt(0.125, 7.3, -0.49)).toBeCloseTo(-0.15351773815439898, 14);
  expect(noiseAt(-52.9, 3.1, 30.75)).toBeCloseTo(0.21862498756687346, 14);
  expect(noiseAt(311.08, 11, -315.4)).toBeCloseTo(0.08313436782200373, 14);
});
