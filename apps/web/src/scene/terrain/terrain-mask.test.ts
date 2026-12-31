import { expect, test } from "bun:test";

import { readTerrain } from "./terrain-mask";

test("the page goes on answering while the map is read", async () => {
  let answers = 0;
  const timer = setInterval(() => {
    answers += 1;
  }, 1);

  await readTerrain();
  clearInterval(timer);

  expect(answers).toBeGreaterThan(5);
});
