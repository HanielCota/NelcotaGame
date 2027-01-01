import {
  type BufferGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
  ShapeGeometry,
  SphereGeometry,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import type { ThingPart } from "../things/thing";
import { STONE_TONES } from "./cut-stone";

const HALF_WIDTH = 4.1;
const HEIGHT = 5.9;
const DEPTH = 2.4;
const FRONT = DEPTH / 2;
const DARK = "#241c27";

/** Half of the body of the Caju de Pedra, from his feet to his cap: a fist on each side. */
const BODY = [
  [1.35, 0],
  [1.5, 1.05],
  [2.5, 0.95],
  [3, 1.9],
  [2.6, 3],
  [1.7, 3.2],
  [1.25, 4.2],
  [0.45, 4.75],
] as const;

/** His whole shape, a little bigger or smaller, always with the feet on the floor. */
function traceBody<Line extends Path>(line: Line, size: number): Line {
  const right = BODY.map(([x, y]) => [x * size, y * size] as const);
  const left = right.toReversed().map(([x, y]) => [-x, y] as const);
  const [first, ...rest] = [...right, ...left];

  if (first !== undefined) {
    line.moveTo(...first);
  }

  for (const corner of rest) {
    line.lineTo(...corner);
  }

  line.closePath();

  return line;
}

/** The whole stone, with his shape open in it. */
function createWall(): BufferGeometry {
  const wall = new Shape();

  wall.moveTo(-HALF_WIDTH, -0.4);
  wall.lineTo(HALF_WIDTH, -0.4);
  wall.lineTo(HALF_WIDTH, HEIGHT);
  wall.lineTo(-HALF_WIDTH, HEIGHT);
  wall.closePath();
  wall.holes.push(traceBody(new Path(), 1));

  return dye(
    new ExtrudeGeometry(wall, { depth: DEPTH, bevelEnabled: false }).translate(0, 0, -FRONT),
    STONE_TONES.side,
  );
}

/** The broken edge around the hole, darker than the stone that people cut. */
function createLip(): BufferGeometry {
  const lip = traceBody(new Shape(), 1.1);

  lip.holes.push(traceBody(new Path(), 0.96));

  return dye(
    new ExtrudeGeometry(lip, { depth: 0.9, bevelEnabled: false }).translate(0, 0, FRONT - 0.72),
    "#948669",
  );
}

/** The dust of the quarry goes in, so no grass grows inside the hole. */
function createFloor(): BufferGeometry {
  return dye(new RoundedBoxGeometry(3, 0.5, DEPTH + 0.1, 1, 0.03), "#b99a6a").translate(
    0,
    -0.19,
    0,
  );
}

/** What he broke when he came out. It all lies beside the wall, away from the fight. */
function createRubble(): BufferGeometry[] {
  return (
    [
      [-2.5, 0.62, 0.3],
      [-1.95, 0.36, 1.1],
      [2.35, 0.5, 0.8],
      [3.05, 0.66, 2],
      [2.7, 0.3, 0.1],
    ] as const
  ).map(([x, size, turn], index) =>
    dye(
      new RoundedBoxGeometry(size, size * 0.8, size, 1, size * 0.16),
      index % 2 === 0 ? STONE_TONES.side : STONE_TONES.top,
    )
      .rotateX(turn * 0.3)
      .rotateY(turn)
      .translate(x, size * 0.32, FRONT + 0.35 + size * 0.3),
  );
}

function createTurf(): BufferGeometry[] {
  const turf = new RoundedBoxGeometry(HALF_WIDTH * 2 + 0.1, 0.4, DEPTH + 0.16, 1, 0.14);
  const tufts = [-3.4, -2.3, -1, 0.5, 1.7, 3.1].map((x, index) =>
    dye(new SphereGeometry(0.42, 8, 6), index % 2 === 0 ? STONE_TONES.grass : STONE_TONES.darkGrass)
      .scale(1.2, 0.8 + (index % 3) * 0.35, 0.45)
      .translate(x, HEIGHT - 0.14, FRONT),
  );

  return [dye(turf, STONE_TONES.grass).translate(0, HEIGHT + 0.04, 0), ...tufts];
}

/** The stone that the Caju de Pedra broke through: the hole still has the shape of his body. */
export function createQuarryMouth(): ThingPart[] {
  return [
    {
      geometry: joinShapes([
        createWall(),
        createLip(),
        createFloor(),
        dye(new ShapeGeometry(traceBody(new Shape(), 1.05)), DARK).translate(0, 0, FRONT - 1),
        ...createRubble(),
        ...createTurf(),
      ]),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
