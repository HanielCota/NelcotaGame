import { BoxGeometry } from "three";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { ThingPart } from "../things/thing";

const HALF_GAUGE = 0.5;

/** A little longer than the distance between two pieces, so the rails stay whole in a curve. */
const RAIL_METERS = 0.96;

const PLANK_TONES = ["#ffffff", "#ddd3c8", "#f0e6da"];

/** One plank with a piece of both rails. It is almost flat, so no blow or mark hides behind it. */
export function createRail(): ThingPart[] {
  const rails = [-HALF_GAUGE, HALF_GAUGE].map((side) =>
    dye(new BoxGeometry(0.1, 0.07, RAIL_METERS).translate(side, 0.09, 0), "#77717f"),
  );

  return [
    {
      geometry: joinShapes([
        dye(new BoxGeometry(1.5, 0.1, 0.26).translate(0, 0.02, 0), "#96602f"),
        ...rails,
      ]),
      material: createToonPaint({ vertexColors: true }),
      hasOutline: false,
      tones: PLANK_TONES,
    },
  ];
}
