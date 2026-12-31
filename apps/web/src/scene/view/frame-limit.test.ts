import { expect, test } from "bun:test";

import { FrameLimit } from "./frame-limit";

const SECONDS = 10;

/** How many pictures a screen like this one draws in a second. */
function drawnPerSecond(screenHertz: number, limit: number): number {
  const frames = new FrameLimit();
  const moments = Array.from({ length: screenHertz * SECONDS }, (_, index) => index);
  const drawn = moments.filter((index) => frames.takes(5000 + (index * 1000) / screenHertz, limit));

  return drawn.length / SECONDS;
}

test.each([
  [60, 0, 60],
  [144, 0, 144],
  [60, 60, 60],
  [60, 30, 30],
  [75, 60, 60],
  [144, 60, 60],
  [144, 30, 30],
  [240, 60, 60],
  [30, 60, 30],
])("a screen of %d Hz with the limit %d draws %d in a second", (hertz, limit, expected) => {
  expect(Math.abs(drawnPerSecond(hertz, limit) - expected)).toBeLessThan(0.5);
});

test("after a pause it does not hurry to make up for what was not drawn", () => {
  const frames = new FrameLimit();

  expect(frames.takes(0, 30)).toBe(true);
  expect(frames.takes(5000, 30)).toBe(true);
  expect(frames.takes(5010, 30)).toBe(false);
  expect(frames.takes(5034, 30)).toBe(true);
});

test("without the limit again, the next picture comes at once", () => {
  const frames = new FrameLimit();

  frames.takes(1000, 30);

  expect(frames.takes(1005, 30)).toBe(false);
  expect(frames.takes(1006, 0)).toBe(true);
});
