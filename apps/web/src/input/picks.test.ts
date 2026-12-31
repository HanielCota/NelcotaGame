import { expect, test } from "bun:test";

import { Picks } from "./picks";

test("a key picks a card once", () => {
  const picks = new Picks();

  picks.pick(2);

  expect([picks.take(true), picks.take(true)]).toEqual([2, null]);
});

test("the cross picks once for each press, and does not walk until it is let go", () => {
  const picks = new Picks();

  picks.take(true);
  expect(picks.readCross([1])).toBe(true);
  expect(picks.take(false)).toBe(1);

  // The last card was picked, with the finger still there.
  expect(picks.readCross([1])).toBe(true);
  expect(picks.readCross([])).toBe(false);
  expect(picks.readCross([1])).toBe(false);
  expect(picks.take(false)).toBeNull();
});

test("who was already walking with the cross picks nothing when the cards come", () => {
  const picks = new Picks();

  picks.readCross([2]);
  picks.take(true);

  expect(picks.readCross([2])).toBe(false);
  expect(picks.take(true)).toBeNull();
});
