import { expect, test } from "bun:test";

import { TOTAL_ECLIPSE } from "@nelcota/game";

import { momentAt } from "./moments";

const { firesAt, growsAt, implodesAt, seconds } = TOTAL_ECLIPSE;

test("the black sun only grows after the scepter is in the ground, and is whole before the beam", () => {
  expect(momentAt(growsAt).grown).toBe(0);
  expect(momentAt(growsAt + 0.1).grown).toBeGreaterThan(0);
  expect(momentAt(firesAt).grown).toBe(1);
});

test("the beam leaves with the first blow, and comes back when the hand closes", () => {
  expect(momentAt(firesAt - 0.01).beam).toBe(0);
  expect(momentAt(firesAt + 0.1).beam).toBeCloseTo(1);
  expect(momentAt(implodesAt - 0.01).beam).toBe(1);
  expect(momentAt(seconds).beam).toBe(0);
});

test("each blow shakes the light, and only while the beam is out", () => {
  expect(momentAt(firesAt - 0.01).pulse).toBe(0);
  expect(momentAt(firesAt).pulse).toBe(1);
  expect(momentAt(firesAt + 0.19).pulse).toBeLessThan(0.1);
  expect(momentAt(implodesAt).pulse).toBe(0);
});

test("nothing is left at the end", () => {
  expect(momentAt(seconds)).toMatchObject({ lane: 0, grown: 0, stones: 0, closed: 1 });
});
