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

/** Half of the border of a blossom petal, from the stem to the notch, as [aside, along]. */
const BLOSSOM_BORDER = [
  [0, -0.15],
  [0.042, -0.095],
  [0.084, -0.02],
  [0.1, 0.055],
  [0.083, 0.115],
  [0.042, 0.148],
  [0, 0.104],
] as const;

/** How much the border of the petal rises around its middle, as a small cup. */
const CUP = 5;

/** The petal of a cherry tree: thin at the stem, round and wide, with a notch at its end. */
export function createBlossomPetal(): BufferGeometry {
  const petal = new PaintedShape();
  const white = new Color("#ffffff");
  const middle = new Vector3(0, 0, 0.01);
  const place = (side: number, [aside, along]: readonly [number, number]): Vector3 =>
    new Vector3(aside * side, (aside ** 2 + along ** 2 * 0.5) * CUP * 0.7, along);

  for (const side of [1, -1]) {
    for (const [index, from] of BLOSSOM_BORDER.entries()) {
      const to = BLOSSOM_BORDER[index + 1];

      if (to !== undefined) {
        // The stem is the darkest part, and one half is in the shade.
        const light = (index < 2 ? 0.62 : 1) * (side === 1 ? 1 : 0.86);

        petal.addTriangle(
          [middle, place(side, from), place(side, to)],
          white.clone().multiplyScalar(light),
        );
      }
    }
  }

  return petal.build();
}
