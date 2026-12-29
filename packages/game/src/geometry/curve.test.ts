import { expect, test } from "bun:test";

import { spacedPoints } from "./curve";

test("a curve that goes nowhere is still made of real points", () => {
  const here = { x: 3, z: -2 };

  expect(spacedPoints([here, here], 1)).toEqual([here, here]);
});
