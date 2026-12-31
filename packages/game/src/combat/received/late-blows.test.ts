import { expect, test } from "bun:test";

import { cleanDelay, LateBlows, MOST_LATE_STEPS } from "./late-blows";

const BLOW = {
  foe: { id: "enemy-0-0", x: 0, z: 0, radius: 1 },
  damage: 10,
  ailment: null,
  thrownTo: null,
  reaches: () => true,
};

test("a blow waits until each person sees it land", () => {
  const blows = new LateBlows();
  const delayOf = (who: string): number => 2 * Number(who === "bia");
  const take = (): string[] => blows.take(delayOf).map(({ who }) => who);

  blows.add("ana", BLOW);
  blows.add("bia", BLOW);

  expect(take()).toEqual(["ana"]);
  expect(take()).toEqual([]);
  expect(take()).toEqual(["bia"]);
  expect(take()).toEqual([]);
});

test("who went away does not get what was coming", () => {
  const blows = new LateBlows();

  blows.add("ana", BLOW);
  blows.forget("ana");

  expect(blows.take(() => 0)).toEqual([]);
});

test.each([
  [3, 3],
  [3.9, 3],
  [-5, 0],
  [Number.NaN, 0],
  [Infinity, 0],
  [10_000, MOST_LATE_STEPS],
])("a delay of %p counts as %p", (asked, allowed) => {
  expect(cleanDelay(asked)).toBe(allowed);
});
