import { expect, test } from "bun:test";

import { spacedPoints } from "../geometry/curve";
import { PLACES } from "./places";
import { BROOKS, currentAt } from "./waters";

test("the water of a brook runs from where it is born to where it ends", () => {
  for (const { points } of BROOKS) {
    const steps = spacedPoints(points, 1);
    const forward = steps.slice(1).map((step, index) => {
      const { x, z } = currentAt(step.x, step.z);
      const [before = step] = steps.slice(index);

      return x * (step.x - before.x) + z * (step.z - before.z);
    });

    expect(Math.min(...forward)).toBeGreaterThan(0.5);
  }
});

test("the water does not run in the middle of the lagoon nor on dry land", () => {
  expect(currentAt(-31, 6)).toEqual({ x: 0, z: 0 });
  expect(currentAt(PLACES.ranch.x, PLACES.ranch.z)).toEqual({ x: 0, z: 0 });
});
