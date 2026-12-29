import { expect, test } from "bun:test";

import { DUMMY_SPOTS } from "./training-yard";

test("the dummies stand far enough from each other for a body to pass", () => {
  const [first, second, third] = DUMMY_SPOTS;
  const sides = [
    [first, second],
    [second, third],
    [third, first],
  ] as const;

  expect(
    Math.min(...sides.map(([one, other]) => Math.hypot(one.x - other.x, one.z - other.z))),
  ).toBeGreaterThan(2.5);
});
