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

test("who always turns to the same side stays within one turn", () => {
  let heading = 0;

  for (let step = 0; step < 100; step += 1) {
    heading = turnTowards(heading, heading + 1, 0.8);

    expect(Math.abs(heading)).toBeLessThanOrEqual(Math.PI);
  }
});
