import { expect, test } from "bun:test";

import { CAMPFIRE, HOUSE } from "@nelcota/game";

import { createSmoke } from "./smoke";

test("the smoke lets who is behind it be seen", () => {
  const materials = createSmoke(HOUSE, CAMPFIRE).map(({ material }) => material);

  expect(materials).toMatchObject([
    { transparent: true, depthWrite: false },
    { transparent: true, depthWrite: false },
  ]);
});
