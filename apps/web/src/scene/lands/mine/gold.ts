import { type BufferGeometry, IcosahedronGeometry } from "three";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { Point } from "../../drawing/shapes/limb";
import type { ThingPart } from "../things/thing";

export const GOLD = { light: "#ffdf6b", middle: "#f7bd2c", dark: "#d48d12" };

const TONES = [GOLD.middle, GOLD.light, GOLD.dark];

/** One nugget, with flat sides that shine in turns. */
export function createNugget([x, y, z]: Point, size: number, turn: number): BufferGeometry {
  return dye(
    new IcosahedronGeometry(size, 0),
    TONES[Math.round(turn) % TONES.length] ?? GOLD.middle,
  )
    .scale(1.15, 0.8, 0.95)
    .rotateY(turn)
    .rotateZ(turn * 0.35)
    .translate(x, y, z);
}

const PILE = [
  [-0.5, 0.2, 0.15, 0.32],
  [0.48, 0.2, 0.1, 0.34],
  [0, 0.22, 0.42, 0.34],
  [-0.1, 0.2, -0.42, 0.32],
  [0.42, 0.18, -0.4, 0.26],
  [-0.62, 0.14, -0.34, 0.22],
  [-0.2, 0.52, 0.02, 0.32],
  [0.24, 0.5, 0.02, 0.3],
  [0.02, 0.8, 0, 0.24],
  [0.82, 0.1, 0.42, 0.16],
  [-0.72, 0.1, 0.56, 0.15],
] as const;

/** What the gang took out of the mine and has not hidden yet. */
export function createGoldPile(): ThingPart[] {
  return [
    {
      geometry: joinShapes(
        PILE.map(([x, y, z, size], index) => createNugget([x, y, z], size, index)),
      ),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
