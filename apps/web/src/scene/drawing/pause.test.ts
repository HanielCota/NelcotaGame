import { expect, test } from "bun:test";

import { doInPieces } from "./pause";

const STEP_MS = 3;

function* workSlowly(steps: number): Generator<number> {
  for (let step = 0; step < steps; step += 1) {
    Bun.sleepSync(STEP_MS);
    yield step;
  }
}

test("a long work gives all of its results, and lets the page draw in the middle of it", async () => {
  let pictures = 0;

  const drawing = setInterval(() => {
    pictures += 1;
  });
  const done = await doInPieces(workSlowly(20));

  clearInterval(drawing);

  expect(done).toEqual(Array.from({ length: 20 }, (_, step) => step));
  expect(pictures).toBeGreaterThan(1);
});
