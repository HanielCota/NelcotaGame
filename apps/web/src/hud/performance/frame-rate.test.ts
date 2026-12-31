import { expect, test } from "bun:test";

import { FrameRate } from "./frame-rate";

test("the first frame starts the sample and slow frames count for their full duration", () => {
  const rate = new FrameRate();

  expect(rate.count(100)).toBeNull();
  expect(rate.count(350)).toBeNull();
  expect(rate.count(600)).toBeNull();
  expect(rate.count(850)).toBeNull();
  expect(rate.count(1100)).toBe(4);
  expect(rate.count(3100)).toBe(1);
});

test("time away from the match does not lower the next sample", () => {
  const rate = new FrameRate();

  rate.count(0);
  rate.reset();
  expect(rate.count(5000)).toBeNull();

  for (let frame = 1; frame < 60; frame += 1) {
    rate.count(5000 + (frame * 1000) / 60);
  }

  expect(rate.count(6000)).toBe(60);
});
