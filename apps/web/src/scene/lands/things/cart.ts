import { type BufferGeometry, CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { dye } from "../../drawing/shapes/dye";

const WOOD = "#9a5f35";
const DARK_WOOD = "#7c4826";
const IRON = "#4b4653";
const LIGHT_IRON = "#a7a2ad";

const HALF_GAUGE = 0.5;

function createWheels(): BufferGeometry[] {
  return [-1, 1].flatMap((side) =>
    [-0.6, 0.6].flatMap((z) => [
      dye(new CylinderGeometry(0.27, 0.27, 0.12, 14), IRON)
        .rotateZ(Math.PI / 2)
        .translate(side * (HALF_GAUGE + 0.1), 0.4, z),
      dye(new CylinderGeometry(0.1, 0.1, 0.16, 8), LIGHT_IRON)
        .rotateZ(Math.PI / 2)
        .translate(side * (HALF_GAUGE + 0.12), 0.4, z),
    ]),
  );
}

function createBox(): BufferGeometry[] {
  const planks = [0.72, 1.06].flatMap((y, index) => [
    dye(
      new RoundedBoxGeometry(1.2, 0.33, 2, 1, 0.05).translate(0, y, 0),
      index === 0 ? DARK_WOOD : WOOD,
    ),
  ]);
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) =>
      dye(
        new RoundedBoxGeometry(0.16, 0.8, 0.16, 1, 0.03).translate(x * 0.58, 0.9, z * 0.96),
        IRON,
      ),
    ),
  );

  return [...planks, ...corners];
}

/** An empty cart of wood and iron, with its wheels over the rails. Each place has its own load. */
export function createCart(): BufferGeometry[] {
  return [...createWheels(), ...createBox()];
}
