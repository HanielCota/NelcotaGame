import { expect, test } from "bun:test";

import { floorHeightAt, PLACES } from "@nelcota/game";

import { createWake } from "./wake";
import { WATER_LEVEL_METERS } from "./water-level";

const PUDDLE = { x: -28.8, z: -17.8 };
const ONE_FRAME = 1 / 60;

test("the rings and the drops go with whoever walks, so the camera never hides them", () => {
  const { object, show } = createWake();

  expect(floorHeightAt(PUDDLE)).toBeLessThan(WATER_LEVEL_METERS);

  for (const place of [PUDDLE, PLACES.ranch]) {
    show(place, ONE_FRAME);

    const isAround = { boundingSphere: { center: { x: place.x, z: place.z } } };

    expect(object.children).toMatchObject([isAround, isAround]);
  }
});
