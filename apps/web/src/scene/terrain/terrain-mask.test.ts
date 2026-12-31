import { expect, test } from "bun:test";

import { DefaultLoadingManager } from "three";

import { readTerrain } from "./terrain-mask";

test("an interrupted scene stops computing the terrain at its next pause", async () => {
  const terrain = readTerrain();

  DefaultLoadingManager.abort();
  await expect(terrain).rejects.toMatchObject({ name: "AbortError" });
});

test("the page goes on answering while the map is read", async () => {
  let answers = 0;
  const timer = setInterval(() => {
    answers += 1;
  }, 1);

  await readTerrain();
  clearInterval(timer);

  expect(answers).toBeGreaterThan(5);
});
