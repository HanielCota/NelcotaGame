import {
  type BufferGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
} from "three";

import { createInstances } from "../../../drawing/instances";
import { createOutlines } from "../../../drawing/paint/outline";
import { createToonPaint } from "../../../drawing/paint/toon";
import { dye } from "../../../drawing/shapes/dye";
import { joinShapes } from "../../../drawing/shapes/join";
import type { Point } from "../../../drawing/shapes/limb";
import { createRoot } from "../../../drawing/shapes/root";
import { type BodyPart, buildBody } from "./made-body";

const BARK = ["#5b3a2a", "#75503a"] as const;
const LIGHT_BARK = "#93694a";
const SKIN = ["#a81f2c", "#c93227"] as const;
const SCAR = "#4a1a1c";
const NUT = ["#4f4238", "#6a5a4a"] as const;
const TOOTH = "#f0dcb0";
const LEAF = ["#7a1f2b", "#a3392c"] as const;

const HEAD: Point = [0, 0.66, 0.42];
/** Its pieces are drawn over a head that stands straight, and he bends over the floor. */
const CROWN: Point = [0, -0.2, 0.26];
const HEAD_RADIUS = 0.6;

/** Where the light of the eyes is, from the neck. `EYES` in `giant-eyes.ts` shine over these holes. */
export const NECK: Point = [0, 0.3, 0.36];
export const SOCKET: Point = [0.23, 0.66, 0.5];

function barkAt({ x, y, z }: { x: number; y: number; z: number }): string {
  const line = Math.sin(x * 23 + Math.sin(y * 9) * 2 + z * 19);

  if (line > 0.75) {
    return LIGHT_BARK;
  }

  return line > 0 ? BARK[1] : BARK[0];
}

function root(way: readonly Point[], near: number, far: number) {
  return dye(createRoot({ way, near, far }), barkAt);
}

/** The same piece at the other side of the body. */
function mirror(way: readonly Point[], side: number): Point[] {
  return way.map(([x, y, z]) => [x * side, y, z]);
}

/** The arms are two roots of the wall, which go around the floor while he sleeps. */
function createArm(side: 1 | -1): BodyPart[] {
  const arm = side === 1 ? "armLeft" : "armRight";
  const fore = side === 1 ? "foreLeft" : "foreRight";
  const fingers: readonly Point[][] = [
    [
      [1.68, 0.16, 1.2],
      [1.62, 0.2, 1.42],
      [1.52, 0.04, 1.54],
    ],
    [
      [1.72, 0.16, 1.18],
      [1.82, 0.2, 1.38],
      [1.8, 0.04, 1.52],
    ],
    [
      [1.62, 0.16, 1.14],
      [1.44, 0.18, 1.26],
      [1.34, 0.04, 1.34],
    ],
  ];
  const upper: Point[] = [
    [0.36, 0.5, 0.02],
    [0.78, 0.68, 0.14],
    [1.18, 0.55, 0.36],
    [1.4, 0.34, 0.62],
  ];
  const lower: Point[] = [
    [1.38, 0.36, 0.58],
    [1.58, 0.22, 0.82],
    [1.7, 0.16, 1.18],
  ];

  return [
    { bone: arm, shape: root(mirror(upper, side), 0.2, 0.15) },
    {
      bone: arm,
      shape: dye(new IcosahedronGeometry(0.19, 1), barkAt).translate(1.4 * side, 0.34, 0.62),
    },
    { bone: fore, shape: root(mirror(lower, side), 0.16, 0.13) },
    {
      bone: fore,
      shape: dye(new IcosahedronGeometry(0.21, 1).scale(1, 0.8, 1), barkAt).translate(
        1.69 * side,
        0.17,
        1.2,
      ),
    },
    ...fingers.map((way): BodyPart => ({
      bone: fore,
      shape: root(mirror(way, side), 0.08, 0.025),
    })),
  ];
}

/** The fruit that he is, old and hard, with the scars of a wood that closed over it. */
function createHead(): BodyPart[] {
  const [x, y, z] = HEAD;
  const apple = dye(new SphereGeometry(HEAD_RADIUS, 36, 26).scale(1, 0.92, 0.9), (corner) => {
    const scar = Math.sin(corner.x * 13 + Math.sin(corner.y * 11) * 1.6);

    if (scar > 0.93) {
      return SCAR;
    }

    return corner.y > 0.06 + Math.sin(corner.x * 9) * 0.08 ? SKIN[0] : SKIN[1];
  });
  const mouth = dye(new SphereGeometry(0.3, 20, 12).scale(1.15, 0.5, 0.45), ({ y: high }) =>
    high < -0.06 ? "#ff8a2b" : "#1c0a0a",
  )
    .rotateX(-0.12)
    .translate(0, -0.08, 0.47);
  const teeth = [-0.24, -0.13, 0, 0.13, 0.24].flatMap((side, index) => [
    dye(new ConeGeometry(0.05, 0.15, 5), TOOTH)
      .rotateX(Math.PI)
      .translate(side, 0.03 - Math.abs(side) * 0.18, 0.61 - Math.abs(side) * 0.35),
    dye(new ConeGeometry(0.042, 0.12, 5), TOOTH).translate(
      side * 0.85 + (index % 2 === 0 ? 0.02 : -0.02),
      -0.19 + Math.abs(side) * 0.15,
      0.59 - Math.abs(side) * 0.35,
    ),
  ]);
  const sockets = [1, -1].map((side) =>
    dye(new SphereGeometry(0.145, 16, 12).scale(1.15, 0.9, 0.6), "#1c0a0a")
      .rotateX(-0.5)
      .translate(SOCKET[0] * side, SOCKET[1] + NECK[1] - y, SOCKET[2] + NECK[2] - z - 0.05),
  );

  return [apple, mouth, ...teeth, ...sockets].map((shape) => ({
    bone: "head",
    shape: shape.translate(x, y, z),
  }));
}

/** The branches that broke through his head, with the last leaves. */
function createBranches(): BufferGeometry[] {
  const branches = [1, -1].flatMap((side) => [
    root(
      mirror(
        [
          [0.34, 1.28, -0.02],
          [0.62, 1.5, -0.1],
          [0.86, 1.6, 0.02],
          [1.02, 1.86, 0.06],
        ],
        side,
      ),
      0.09,
      0.03,
    ),
    root(
      mirror(
        [
          [0.7, 1.54, -0.08],
          [0.74, 1.76, -0.12],
          [0.64, 1.96, -0.06],
        ],
        side,
      ),
      0.05,
      0.02,
    ),
  ]);
  const leaves = [1, -1].flatMap((side) =>
    (
      [
        [1.02, 1.9, 0.06, 0.13],
        [0.9, 1.78, 0.14, 0.1],
        [0.62, 2, -0.06, 0.12],
        [0.76, 1.84, -0.02, 0.09],
      ] as const
    ).map(([x, y, z, radius], index) =>
      dye(
        new IcosahedronGeometry(radius, 1).scale(1.2, 0.55, 1.1),
        LEAF[index % 2 === 0 ? 0 : 1],
      ).translate(x * side, y, z),
    ),
  );

  return [...branches, ...leaves];
}

/** Heavy brows that never open, and the seed and the branches as a crown. */
function createCrown(): BodyPart[] {
  const brows = [1, -1].map((side) =>
    root(
      mirror(
        [
          [0.02, 1.2, 0.62],
          [0.2, 1.32, 0.6],
          [0.44, 1.42, 0.4],
          [0.62, 1.36, 0.16],
        ],
        side,
      ),
      0.075,
      0.05,
    ),
  );
  const nut = dye(new TorusGeometry(0.23, 0.15, 12, 22, Math.PI * 1.1), ({ x, y }) =>
    Math.sin(Math.atan2(y, x) * 9) > 0.2 ? NUT[1] : NUT[0],
  )
    .rotateX(-0.35)
    .rotateZ(-0.12)
    .translate(0, 1.38, 0.02);

  return [...brows, nut, ...createBranches()].map((shape) => ({
    bone: "head",
    shape: shape.translate(...CROWN),
  }));
}

/** What holds him to the wall: a trunk as wide as a house, and the roots that open around it. */
function createTrunk(): BodyPart[] {
  const trunk = root(
    [
      [0, -0.12, -0.12],
      [0, 0.2, -0.04],
      [0, 0.44, 0.26],
    ],
    0.6,
    0.5,
  );
  const feet = [-1.15, -0.62, -0.2, 0.24, 0.66, 1.1].map((turn, index) =>
    root(
      [
        [Math.sin(turn) * 0.4, 0.3, Math.cos(turn) * 0.32],
        [Math.sin(turn) * 0.66, 0.12, Math.cos(turn) * 0.56],
        [
          Math.sin(turn + 0.12) * 0.95,
          -0.03,
          Math.cos(turn + 0.12) * (index % 2 === 0 ? 0.8 : 0.72),
        ],
      ],
      0.15,
      0.04,
    ),
  );

  return [
    { bone: "chest", shape: trunk },
    ...feet.map((shape): BodyPart => ({ bone: "body", shape })),
  ];
}

/** The oldest cashew of all, which grew out of the wall of the tree that it came from. */
export function createCajuBravoBody(): Group {
  return buildBody({
    joints: {
      body: [0, 0, 0],
      chest: [0, 0.12, 0],
      head: NECK,
      armLeft: [0.4, 0.5, 0.04],
      foreLeft: [1.4, 0.34, 0.62],
      armRight: [-0.4, 0.5, 0.04],
      foreRight: [-1.4, 0.34, 0.62],
    },
    parts: [...createTrunk(), ...createHead(), ...createCrown(), ...createArm(1), ...createArm(-1)],
  });
}

const HERE = [new Matrix4()];

/** His arms before he wakes up, when everybody takes them for two more roots. */
export function createSleepingArms(): Group {
  // While nobody is there to hold them, they leave the ground behind the edge.
  const ends = ([1, -1] as const).map((side) =>
    root(
      mirror(
        [
          [0.4, 0.52, 0.03],
          [0.3, 0.42, -0.26],
          [0.42, -0.2, -0.6],
        ],
        side,
      ),
      0.2,
      0.24,
    ),
  );
  const arms = [...createArm(1), ...createArm(-1)].map(({ shape }) => shape);
  const geometry = joinShapes([...arms, ...ends]);
  const material = createToonPaint({ vertexColors: true });

  return new Group().add(
    createOutlines(geometry, HERE),
    createInstances({ geometry, material }, HERE),
  );
}
