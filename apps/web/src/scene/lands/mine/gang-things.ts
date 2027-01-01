import { BoxGeometry, type BufferGeometry, CylinderGeometry } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createLimb } from "../../drawing/shapes/limb";
import { createCart } from "../things/cart";
import type { ThingPart } from "../things/thing";
import { createNugget, GOLD } from "./gold";

const WOOD = "#a8642f";
const DARK_WOOD = "#7c4826";
const PAPER = "#f2e2b6";
const INK = "#5a3219";

function paintShapes(shapes: readonly BufferGeometry[]): ThingPart[] {
  return [{ geometry: joinShapes(shapes), material: createToonPaint({ vertexColors: true }) }];
}

const LOAD = [
  [-0.3, 1.3, -0.62, 0.34],
  [0.28, 1.32, -0.5, 0.36],
  [-0.24, 1.34, 0.02, 0.38],
  [0.3, 1.3, 0.18, 0.34],
  [-0.28, 1.3, 0.64, 0.34],
  [0.26, 1.28, 0.7, 0.3],
  [0, 1.62, -0.28, 0.3],
  [0.04, 1.6, 0.36, 0.28],
] as const;

/** The cart of the quarry, full of gold. */
export function createGoldCart(): ThingPart[] {
  return paintShapes([
    ...createCart(),
    ...LOAD.map(([x, y, z, size], index) => createNugget([x, y, z], size, index + 1)),
  ]);
}

/** One stick, with its fuse. */
function createStick(x: number, z: number, index: number): BufferGeometry[] {
  const top = 0.98 + (index % 3) * 0.07;

  return [
    dye(
      new CylinderGeometry(0.1, 0.1, 0.8, 8).translate(x, top - 0.4, z),
      index % 2 === 0 ? "#d8402f" : "#b92f25",
    ),
    dye(createLimb([[x, top, z], [x + 0.07, top + 0.24, z + 0.03], 0.025, 0.02]), PAPER),
  ];
}

/** An open box of dynamite. It is only scenery, and never blows up. */
export function createDynamite(): ThingPart[] {
  const sticks = [-0.36, -0.12, 0.12, 0.36].flatMap((x, column) =>
    [-0.16, 0.12].flatMap((z, row) => createStick(x, z, column + row)),
  );

  return paintShapes([
    dye(new RoundedBoxGeometry(1.14, 0.62, 0.84, 1, 0.05).translate(0, 0.3, 0), WOOD),
    dye(new RoundedBoxGeometry(1.2, 0.12, 0.9, 1, 0.04).translate(0, 0.54, 0), DARK_WOOD),
    dye(new RoundedBoxGeometry(1.2, 0.12, 0.9, 1, 0.04).translate(0, 0.1, 0), DARK_WOOD),
    ...sticks,
  ]);
}

/** The face of the Caju Dourado on a paper, and a line where the prize is written. */
function createPaper(): BufferGeometry[] {
  const front = 0.12;

  return [
    dye(new BoxGeometry(1.3, 1.6, 0.06).translate(0, 1.62, 0.07), PAPER),
    dye(
      new CylinderGeometry(0.28, 0.28, 0.04, 16).rotateX(Math.PI / 2).translate(0, 1.6, front),
      GOLD.middle,
    ),
    dye(new BoxGeometry(0.9, 0.09, 0.05).translate(0, 1.82, front + 0.01), INK),
    dye(new BoxGeometry(0.46, 0.22, 0.05).translate(0, 1.94, front + 0.01), INK),
    dye(new BoxGeometry(0.06, 0.1, 0.05).translate(-0.1, 1.62, front + 0.02), INK),
    dye(new BoxGeometry(0.06, 0.1, 0.05).translate(0.1, 1.62, front + 0.02), INK),
    dye(new BoxGeometry(0.86, 0.1, 0.04).translate(0, 2.24, front - 0.02), INK),
    dye(new BoxGeometry(0.7, 0.08, 0.04).translate(0, 1.12, front - 0.02), INK),
  ];
}

/** A drawing of who everybody is looking for, without a word to read. */
export function createWantedPoster(): ThingPart[] {
  return paintShapes([
    dye(createLimb([[-0.72, -0.3, 0], [-0.7, 2.6, 0], 0.09, 0.08]), WOOD),
    dye(createLimb([[0.72, -0.3, 0], [0.7, 2.5, 0], 0.09, 0.08]), WOOD),
    dye(new RoundedBoxGeometry(1.66, 1.5, 0.08, 1, 0.03).translate(0, 1.62, 0), DARK_WOOD),
    ...createPaper(),
  ]);
}
