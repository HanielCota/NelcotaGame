import { expect, test } from "bun:test";

import { groundHeightAt, LANDS } from "@nelcota/game";

import { heightField, prepareHeightField } from "./height-field";
import { TILE_METERS, tilesOfGround } from "./tiles";

test("a land that was measured little by little has the height of its ground", async () => {
  await prepareHeightField("backlands");

  const field = heightField("backlands");
  const banks = tilesOfGround(LANDS.backlands.middle)
    .filter(({ isLevel }) => !isLevel)
    .map(({ x, z }) => ({ x: x + TILE_METERS / 2, z: z + TILE_METERS / 2 }));
  const round = (height: number): number => Math.round(height * 1000);

  expect(banks.map(({ x, z }) => round(field.at(x, z)))).toEqual(
    banks.map(({ x, z }) => round(groundHeightAt(x, z))),
  );
  expect(banks.some(({ x, z }) => field.at(x, z) < 0)).toBe(true);
});
