import {
  type BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  type Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createLimb, type Limb } from "../../drawing/shapes/limb";
import type { ThingPart } from "../things/thing";
import { createNugget, GOLD } from "./gold";

const DEPTH = 2.4;
const FRONT = DEPTH / 2;

const ROCK = { light: "#b4afa5", side: "#98938d", low: "#7f7a78", groove: "#6a6568" };
const GRASS = ["#93ad3c", "#788f33"];
const LOG = "#b0682f";
const DARK_LOG = "#8f5226";
const DARK = "#1d141d";

/** The top of the rock, from the left to the right. */
const SKYLINE = [
  [-4.1, 2.9],
  [-3.5, 4.5],
  [-2, 5.5],
  [0.2, 6],
  [2.2, 5.6],
  [3.5, 4.6],
  [4.1, 3],
] as const;

/** Half of the hole, a little wider at the floor. */
const HOLE = { low: 2.1, high: 1.8, height: 3.5 };

function createRock(): BufferGeometry {
  const rock = new Shape();
  const hole = new Path();

  rock.moveTo(-4.3, -0.5);
  SKYLINE.forEach(([x, y]) => rock.lineTo(x, y));
  rock.lineTo(4.3, -0.5);
  rock.closePath();

  hole.moveTo(-HOLE.low, -0.4);
  hole.lineTo(-HOLE.high, HOLE.height);
  hole.lineTo(HOLE.high, HOLE.height);
  hole.lineTo(HOLE.low, -0.4);
  hole.closePath();
  rock.holes.push(hole);

  const shape = new ExtrudeGeometry(rock, {
    depth: DEPTH - 0.5,
    bevelThickness: 0.25,
    bevelSize: 0.22,
    bevelSegments: 1,
  });

  return dye(shape.translate(0, 0, 0.25 - FRONT), ({ y }) => (y > 1.2 ? ROCK.side : ROCK.low));
}

/** Big stones at the foot and on the face, so the rock is not a flat wall. */
function createBoulders(): BufferGeometry[] {
  return (
    [
      [-3.6, 0.6, 1.9, 0.4],
      [3.7, 0.5, 1.7, 1.1],
      [-3.3, 2.5, 1.5, 0.9],
      [3.25, 2.3, 1.6, 0.2],
      [-1.5, 4.75, 1.1, 0.5],
      [1.9, 4.6, 1.2, 1.2],
    ] as const
  ).map(([x, y, size, turn], index) =>
    dye(
      new RoundedBoxGeometry(size, size * 0.95, size * 0.8, 1, size * 0.14),
      index % 2 === 0 ? ROCK.light : ROCK.side,
    )
      .rotateZ(turn * 0.2)
      .rotateY(turn * 0.35)
      .translate(x, y, FRONT - size * 0.2),
  );
}

/** Warm light far inside, and dark close to the sides. */
function toneOfTunnel({ x, y }: Vector3): string {
  const away = Math.hypot(x, (y - 1.3) * 0.9);

  if (away < 0.5) {
    return "#a86f2a";
  }

  return away < 1.25 ? "#4a2f26" : DARK;
}

function createTunnel(): BufferGeometry[] {
  return [
    dye(new PlaneGeometry(4.4, 4, 12, 12).translate(0, 1.7, 0.2 - FRONT), toneOfTunnel),
    dye(new RoundedBoxGeometry(4, 0.3, DEPTH, 1, 0.03).translate(0, -0.13, 0), "#8d5a33"),
  ];
}

/** Two posts, a beam over them and what holds the corners. */
const LOGS: readonly (readonly [Limb, string])[] = [
  [[[-2.25, -0.4, 1.5], [-2, 3.8, 1.5], 0.36, 0.3], LOG],
  [[[2.25, -0.4, 1.5], [2, 3.8, 1.5], 0.36, 0.3], LOG],
  [[[-3, 3.75, 1.5], [3, 3.85, 1.5], 0.36, 0.36], DARK_LOG],
  [[[-2.1, 2.5, 1.56], [-1, 3.65, 1.56], 0.16, 0.16], DARK_LOG],
  [[[2.1, 2.5, 1.56], [1, 3.65, 1.56], 0.16, 0.16], DARK_LOG],
  [[[-1.9, 0, 0.2], [-1.75, 3.3, 0.2], 0.24, 0.22], DARK_LOG],
  [[[1.9, 0, 0.2], [1.75, 3.3, 0.2], 0.24, 0.22], DARK_LOG],
  [[[-2, 3.25, 0.2], [2, 3.3, 0.2], 0.24, 0.24], DARK_LOG],
];

/** A coin with his hat and his eyes, so nobody doubts whose mine this is. */
function createSign(): BufferGeometry[] {
  const y = 4.15;
  const disc = (radius: number, z: number, tone: string) =>
    dye(
      new CylinderGeometry(radius, radius, 0.14, 24).rotateX(Math.PI / 2).translate(0, y, z),
      tone,
    );
  const mark = (x: number, up: number, width: number, height: number) =>
    dye(new RoundedBoxGeometry(width, height, 0.08, 1, 0.03).translate(x, y + up, 2.16), "#6b3d0d");

  return [
    disc(0.88, 1.96, GOLD.dark),
    disc(0.76, 2.04, GOLD.middle),
    mark(0, 0.16, 1.1, 0.15),
    mark(0, 0.36, 0.58, 0.32),
    mark(-0.22, -0.16, 0.14, 0.2),
    mark(0.22, -0.16, 0.14, 0.2),
  ];
}

/** They hang from both ends of the beam, out of the way of who fights. */
function createLamps(): BufferGeometry[] {
  return [-2.85, 2.85].flatMap((x) => [
    dye(createLimb([[x, 3.7, 1.75], [x, 3.1, 1.75], 0.035, 0.035]), DARK_LOG),
    dye(new RoundedBoxGeometry(0.34, 0.44, 0.34, 1, 0.06).translate(x, 2.84, 1.75), "#ffe08a"),
    dye(new RoundedBoxGeometry(0.46, 0.1, 0.46, 1, 0.03).translate(x, 3.1, 1.75), "#4b3a2c"),
    dye(new RoundedBoxGeometry(0.42, 0.09, 0.42, 1, 0.03).translate(x, 2.59, 1.75), "#4b3a2c"),
  ]);
}

/** The gold that is still in the rock, in lines that branch. */
const VEINS: readonly Limb[] = [
  [[-3.9, 1.5, 1.35], [-3.2, 2.2, 1.95], 0.03, 0.07],
  [[-3.2, 2.2, 1.95], [-3.55, 3.1, 1.75], 0.07, 0.03],
  [[-3.55, 3.1, 1.75], [-2.6, 4.2, 1.4], 0.06, 0.03],
  [[-3.2, 2.2, 1.95], [-2.7, 2.35, 1.85], 0.05, 0.02],
  [[3.9, 1.3, 1.35], [3.1, 2, 1.98], 0.03, 0.07],
  [[3.1, 2, 1.98], [3.5, 3, 1.8], 0.07, 0.03],
  [[3.5, 3, 1.8], [2.7, 4.3, 1.45], 0.06, 0.03],
];

function createGold(): BufferGeometry[] {
  return [
    ...VEINS.map((vein, index) =>
      dye(createLimb(vein), index % 2 === 0 ? GOLD.middle : GOLD.light),
    ),
    createNugget([-3.2, 2.2, 1.98], 0.24, 1),
    createNugget([-3.55, 3.1, 1.78], 0.2, 2),
    createNugget([3.1, 2, 2], 0.24, 4),
    createNugget([3.5, 3, 1.82], 0.2, 3),
  ];
}

/** Grass over the rock, as on the cliff beside it. */
function createTurf(): BufferGeometry[] {
  return SKYLINE.slice(1, -1).flatMap(([x, y], index) => [
    dye(new SphereGeometry(1, 10, 7), GRASS[0] ?? "")
      .scale(1.25, 0.34, 1.35)
      .translate(x, y + 0.1, 0),
    dye(new SphereGeometry(0.5, 8, 6), GRASS[1] ?? "")
      .scale(1.1, 0.9 + (index % 3) * 0.3, 0.45)
      .translate(x + 0.4, y - 0.15, FRONT),
  ]);
}

/** Where the rails come out of the cliff of the waterfall: logs, a sign of gold and a light inside. */
export function createMineMouth(): ThingPart[] {
  return [
    {
      geometry: joinShapes([
        createRock(),
        ...createBoulders(),
        ...createTunnel(),
        ...LOGS.map(([log, tone]) => dye(createLimb(log), tone)),
        ...createSign(),
        ...createLamps(),
        ...createGold(),
        ...createTurf(),
      ]),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
