import { expect, test } from "bun:test";

import { createBlossomPetal } from "./petal";

test("the petal of a blossom is round, thin at the stem and has a notch at its end", () => {
  const places = createBlossomPetal().getAttribute("position");
  const points = Array.from({ length: places.count }, (_, index) => ({
    aside: Math.abs(places.getX(index)),
    along: places.getZ(index),
  }));
  const widest = points.toSorted((one, other) => other.aside - one.aside).at(0);
  const middle = points.filter(({ aside }) => aside === 0).map(({ along }) => along);
  const longest = Math.max(...points.map(({ along }) => along));

  expect(widest?.along).toBeGreaterThan(0); // closer to the end than to the stem
  expect(Number(widest?.aside) * 2).toBeGreaterThan(0.18); // a leaf would be much thinner than its 0.3
  expect(Math.max(...middle)).toBeLessThan(longest - 0.03);
});
