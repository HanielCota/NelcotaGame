import { expect, test } from "bun:test";

import { BoxGeometry, type BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { takeWheelApart } from "./mill";

const BOX_TRIANGLES = 12;

/** A house up to the wall, eaves over the wheel, and a wheel in its place in the model. */
function buildMill(): BufferGeometry {
  return mergeGeometries([
    new BoxGeometry(3.4, 4, 4).translate(0, 2, 0),
    new BoxGeometry(1, 0.1, 5).translate(2.5, 3.9, 0),
    new BoxGeometry(1, 2, 2).translate(2.5, 1.9, -0.17),
  ]);
}

test("only the wheel leaves the house, and it turns around its own middle", () => {
  const { house, wheel } = takeWheelApart(buildMill());

  expect(house.getIndex()?.count).toBe(BOX_TRIANGLES * 3 * 2);
  expect(wheel.getIndex()?.count).toBe(BOX_TRIANGLES * 3);

  const turning = wheel.toNonIndexed();

  turning.computeBoundingBox();

  expect(turning.boundingBox?.max.y).toBeCloseTo(1);
  expect(turning.boundingBox?.min.y).toBeCloseTo(-1);
});
