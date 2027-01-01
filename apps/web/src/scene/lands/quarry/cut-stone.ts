import { type BufferGeometry, SphereGeometry, Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { ThingPart } from "../things/thing";

const WIDTH = 3.3;
const DEPTH = 2.2;
const TOP = 1.9;

/** It goes this deep, so a stone of the highest step still ends under the ground. */
const BOTTOM = -4.2;

const EDGE = 0.1;

/** Two neighbours never have the same one, so it is easy to see where each stone ends. */
const COPY_TONES = ["#ffffff", "#e9e4da", "#f8f1e2", "#dfdbd4"];

export const STONE_TONES = {
  top: "#e2d7ba",
  side: "#c4b692",
  low: "#ab9d7b",
  groove: "#8f8162",
  grass: "#9cc245",
  darkGrass: "#7fa838",
};

/** Lighter where the sun falls, and darker close to the floor of each step. */
export function toneOfStone({ y }: Vector3): string {
  if (y > TOP - EDGE * 1.1) {
    return STONE_TONES.top;
  }

  return y > BOTTOM + 1 ? STONE_TONES.side : STONE_TONES.low;
}

/** The half holes of the drill, where the next stone was split from this one. */
function createGrooves(): BufferGeometry[] {
  return [-1.28, -0.86, -0.3, 0.14, 0.72, 1.24].map((x, index) => {
    const meters = 0.75 + (index % 3) * 0.28;

    return dye(
      new RoundedBoxGeometry(0.09, meters, 0.06, 1, 0.03).translate(
        x,
        TOP - 0.16 - meters / 2,
        DEPTH / 2,
      ),
      STONE_TONES.groove,
    );
  });
}

/** The crack between two courses of stone, and a few chips at the foot of the step. */
function createMarks(): BufferGeometry[] {
  return [
    dye(
      new RoundedBoxGeometry(1.5, 0.05, 0.05, 1, 0.02)
        .rotateZ(0.06)
        .translate(-0.75, 0.38, DEPTH / 2),
      STONE_TONES.groove,
    ),
    dye(
      new RoundedBoxGeometry(0.9, 0.05, 0.05, 1, 0.02)
        .rotateZ(-0.1)
        .translate(0.9, 0.62, DEPTH / 2),
      STONE_TONES.groove,
    ),
    dye(
      new RoundedBoxGeometry(0.42, 0.3, 0.34, 1, 0.07).rotateY(0.5).translate(1.05, 0.08, 1.32),
      STONE_TONES.side,
    ),
    dye(
      new RoundedBoxGeometry(0.26, 0.2, 0.24, 1, 0.05).rotateY(1.1).translate(0.66, 0.04, 1.42),
      STONE_TONES.top,
    ),
  ];
}

function createStone(): BufferGeometry[] {
  const block = new RoundedBoxGeometry(WIDTH, TOP - BOTTOM, DEPTH, 1, EDGE).translate(
    0,
    (TOP + BOTTOM) / 2,
    0,
  );

  return [dye(block, toneOfStone), ...createGrooves(), ...createMarks()];
}

function paintShapes(shapes: BufferGeometry[]): ThingPart[] {
  return [
    {
      geometry: joinShapes(shapes),
      material: createToonPaint({ vertexColors: true }),
      tones: COPY_TONES,
    },
  ];
}

/** One big stone of a step, cut with a drill. Its front looks to the south. */
export function createCutStone(): ThingPart[] {
  return paintShapes(createStone());
}

/** The same stone where the meadow already came back: grass over its top, hanging from the edge. */
export function createGrassyStone(): ThingPart[] {
  const turf = new RoundedBoxGeometry(WIDTH + 0.08, 0.34, DEPTH + 0.12, 1, 0.12).translate(
    0,
    TOP + 0.02,
    0,
  );
  const tufts = [-1.2, -0.55, 0.2, 0.95].map((x, index) =>
    dye(new SphereGeometry(0.34, 8, 6), index % 2 === 0 ? STONE_TONES.grass : STONE_TONES.darkGrass)
      .scale(1.15, 0.9 + (index % 3) * 0.3, 0.45)
      .translate(x, TOP - 0.16, DEPTH / 2),
  );

  return paintShapes([...createStone(), dye(turf, STONE_TONES.grass), ...tufts]);
}
