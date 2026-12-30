import { expect, test } from "bun:test";

import { turnTowards } from "./blend";

const SOUTH_WEST = -Math.PI * 0.75;
const NORTH_WEST = Math.PI * 0.75;

test("turns by the shortest way, also across the north", () => {
  const halfWay = turnTowards(NORTH_WEST, SOUTH_WEST, 0.5);

  expect(Math.cos(halfWay)).toBeCloseTo(-1);
});

test("starts at the first heading and ends at the second", () => {
  expect(turnTowards(0.4, 1.2, 0)).toBeCloseTo(0.4);
  expect(turnTowards(0.4, 1.2, 1)).toBeCloseTo(1.2);
});
