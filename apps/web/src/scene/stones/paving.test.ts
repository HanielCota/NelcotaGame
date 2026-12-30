import { expect, test } from "bun:test";

import { STONE_CIRCLE, SUN_SLAB_RADIUS } from "@nelcota/game";
import { type BufferGeometry, Color, Vector3 } from "three";

import { OUTLINE_COLOR } from "../drawing/paint/outline";
import { createPaving } from "./paving";

const INK = new Vector3().setFromColor(new Color(OUTLINE_COLOR));
const MIDDLE = new Vector3(STONE_CIRCLE.x, 0, STONE_CIRCLE.z);

function read(geometry: BufferGeometry, name: string): Vector3[] {
  const values = geometry.getAttribute(name);

  return Array.from({ length: values.count }, (_, index) =>
    new Vector3().fromBufferAttribute(values, index),
  );
}

/** To where the ink of the stone in the middle looks. */
function readInk(geometry: BufferGeometry): Vector3[] {
  const places = read(geometry, "position");
  const colors = read(geometry, "color");

  return read(geometry, "normal").filter((_, index) => {
    const isInk = (colors[index]?.distanceTo(INK) ?? Infinity) < 0.001;

    return isInk && (places[index]?.setY(0).distanceTo(MIDDLE) ?? Infinity) < SUN_SLAB_RADIUS;
  });
}

test("the line of ink is around the feet of the stone, where people see it from above", () => {
  const heights = readInk(createPaving().geometry).map(({ y }) => y);

  expect(heights.length).toBeGreaterThan(0);
  expect(Math.min(...heights)).toBeGreaterThan(0.9);
});
