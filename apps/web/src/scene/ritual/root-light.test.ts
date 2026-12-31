import { expect, test } from "bun:test";

import { altarOf, metersBetween, PHASES, RITUAL } from "@nelcota/game";

import { trembleAt } from "./awakening";
import { wayOfRoot } from "./root-light";

const TREE = { x: -20, z: 15 };

test.each(PHASES)(
  "the root of the phase %i goes from the tree to the altar without a gap",
  (phase) => {
    const altar = altarOf(phase);
    const from = { x: altar.x - 30, z: altar.z + 25 };
    const [first, ...others] = wayOfRoot(from, altar, 2);
    let before = from;

    expect(first).toEqual(from);

    for (const point of others) {
      expect(metersBetween(before, point)).toBeLessThan(1);
      before = point;
    }

    expect(metersBetween(before, altar)).toBeLessThan(0.01);
  },
);

test("two roots never draw the same line", () => {
  const altar = altarOf(1);

  expect(wayOfRoot(TREE, altar, 0)).not.toEqual(wayOfRoot(TREE, altar, 1));
});

test("the great tree trembles only while the last boss wakes up in it", () => {
  expect(trembleAt(null)).toBe(0);
  expect(trembleAt(0)).toBe(0);
  expect(trembleAt(RITUAL.wakingSeconds)).toBe(1);
  expect(trembleAt(RITUAL.wakingSeconds + 1)).toBe(0);
});
