import { type BufferGeometry, Color, Vector3 } from "three";

import { PaintedShape } from "./painted-shape";

const HALF_LENGTH = 0.15;
const HALF_WIDTH = 0.075;

/** A small white petal around its middle, folded a little, with one half in the shade. */
export function createPetal(): BufferGeometry {
  const light = new Color("#ffffff");
  const stem = new Vector3(0, 0, -HALF_LENGTH);
  const tip = new Vector3(0, 0.02, HALF_LENGTH);
  const side = new Vector3(HALF_WIDTH, 0.03, 0.02);
  const petal = new PaintedShape();

  petal.addTriangle([stem, tip, side], light);
  petal.addTriangle(
    [stem, side.clone().setX(-HALF_WIDTH), tip],
    light.clone().multiplyScalar(0.72),
  );

  return petal.build();
}
