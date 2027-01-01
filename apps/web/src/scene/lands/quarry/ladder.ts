import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createLimb, type Point } from "../../drawing/shapes/limb";
import type { ThingPart } from "../things/thing";

const METERS = 2.7;
const HALF_WIDTH = 0.36;
const RUNGS = 6;

/** How far back its top rests, on the stone behind it. */
const LEAN = 0.62;

function at(x: number, share: number): Point {
  return [x, METERS * share - 0.05, -LEAN * share];
}

/** A wooden ladder that rests on a step of the quarry. */
export function createLadder(): ThingPart[] {
  const sides = [-HALF_WIDTH, HALF_WIDTH].map((x) =>
    dye(createLimb([at(x, 0), at(x, 1), 0.075, 0.065]), "#a4582c"),
  );
  const rungs = Array.from({ length: RUNGS }, (_, index) => {
    const share = (index + 0.7) / RUNGS;

    return dye(
      createLimb([at(-HALF_WIDTH - 0.06, share), at(HALF_WIDTH + 0.06, share), 0.05, 0.05]),
      "#d08a4b",
    );
  });

  return [
    {
      geometry: joinShapes([...sides, ...rungs]),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
