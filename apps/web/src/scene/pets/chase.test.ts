import { expect, test } from "bun:test";

import { LANDMARKS, metersBetween } from "@nelcota/game";

import { birdAt, catAt, laughAt, leapAt, LOOP_SECONDS } from "./chase";

const MOMENTS = Array.from({ length: 360 }, (_, index) => (index / 360) * LOOP_SECONDS);

/** The back of the cat is this high, and her paws reach a little more. */
const CAT_METERS = 0.9;

test("the cat never catches the bird, but almost does", () => {
  const gaps = MOMENTS.map((moment) => {
    const [bird, cat] = [birdAt(moment), catAt(moment)];

    return Math.hypot(metersBetween(bird, cat), bird.height - cat.height - CAT_METERS);
  });

  expect(Math.min(...gaps)).toBeGreaterThan(0.3);
  expect(Math.min(...gaps)).toBeLessThan(0.7);
});

test("she leaps once in each direction, and he laughs only after it", () => {
  const changes = MOMENTS.map(
    (moment) => Math.sign(leapAt(moment)) - Math.sign(leapAt(moment - LOOP_SECONDS / 360)),
  );

  expect(changes.filter((change) => change === 1)).toHaveLength(2);
  expect(laughAt(0)).toBe(0);
  expect(laughAt(LOOP_SECONDS / 4)).toBe(1);
  expect(laughAt(LOOP_SECONDS / 2)).toBe(0);
});

test("the way goes from side to side and comes back to its start without a jump", () => {
  const sides = MOMENTS.map((moment) => birdAt(moment).x);

  expect(Math.max(...sides)).toBeGreaterThan(3);
  expect(Math.min(...sides)).toBeLessThan(-3);
  expect(metersBetween(catAt(0), catAt(LOOP_SECONDS))).toBeCloseTo(0);
  expect(metersBetween(birdAt(0), birdAt(LOOP_SECONDS))).toBeCloseTo(0);
});

test("the cat runs into nothing of the ranch", () => {
  const things = Object.values(LANDMARKS).flatMap(({ room, places }) =>
    places.map((place) => ({ room, place })),
  );
  const crossed = things.filter(({ room, place }) =>
    MOMENTS.some((moment) => metersBetween(catAt(moment), place) < room),
  );

  expect(crossed).toEqual([]);
});
