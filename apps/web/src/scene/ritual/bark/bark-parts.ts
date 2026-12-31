import type { MiniBossKind } from "@nelcota/game";
import {
  BoxGeometry,
  type BufferGeometry,
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";

import { createPart } from "./bark-piece";
import { EGG_METERS, radiusAt } from "./bark-plates";

const INK = "#2b1a12";
const EYE_HEIGHT = 1.14;
const MOUTH_HEIGHT = 0.76;
const SIDES = [-1, 1] as const;

/** The skin in front, at this height in meters. */
function frontAt(meters: number): number {
  return radiusAt(meters / EGG_METERS);
}

interface EyeLook {
  readonly white: string;
  readonly iris: string;
  readonly size?: number;
  readonly height?: number;
  readonly aside?: number;
  readonly front?: number;
}

/** Two angry eyes, with the brows down in the middle. */
function createEyes({
  white,
  iris,
  size = 0.17,
  height = EYE_HEIGHT,
  aside = 0.27,
  front = frontAt(height) - 0.02,
}: EyeLook): BufferGeometry[] {
  return SIDES.flatMap((side) => [
    createPart(new SphereGeometry(size, 14, 10).scale(1, 1, 0.55), white, [
      side * aside,
      height,
      front,
    ]),
    createPart(new SphereGeometry(size * 0.5, 10, 8).scale(1, 1, 0.5), iris, [
      side * aside * 0.86,
      height - size * 0.12,
      front + size * 0.42,
    ]),
    createPart(new SphereGeometry(size * 0.24, 8, 6).scale(1, 1, 0.5), INK, [
      side * aside * 0.84,
      height - size * 0.12,
      front + size * 0.62,
    ]),
    createPart(new BoxGeometry(size * 2.5, size * 0.62, 0.14).rotateZ(side * 0.42), INK, [
      side * aside,
      height + size * 1.02,
      front + 0.06,
    ]),
  ]);
}

function createMouth(tone: string, width: number, height: number): BufferGeometry {
  return createPart(new SphereGeometry(1, 16, 10).scale(width, height, 0.09), tone, [
    0,
    MOUTH_HEIGHT,
    frontAt(MOUTH_HEIGHT) - 0.01,
  ]);
}

function createTeeth(tone: string, places: readonly number[], up: number): BufferGeometry[] {
  return places.map((x) =>
    createPart(new BoxGeometry(0.13, 0.15, 0.08), tone, [
      x,
      MOUTH_HEIGHT + up,
      frontAt(MOUTH_HEIGHT) + 0.07,
    ]),
  );
}

/** Points that leave the skin all around. */
function createSpikes(tone: string, count: number, meters: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, index) => {
    // The golden angle never puts two of them in the same line.
    const turn = 0.9 + index * 2.4;
    const height = 0.25 + ((index * 0.37) % 1) * (EGG_METERS - 0.45);
    const reach = frontAt(height) + meters * 0.4;

    return createPart(
      new ConeGeometry(0.055, meters, 6).rotateX(Math.PI / 2).rotateY(turn),
      tone,
      [Math.sin(turn) * reach, height, Math.cos(turn) * reach],
      ((index * 0.29) % 1) * 0.8,
    );
  });
}

/** The brim of a hat around the open top. */
function createBrim(tone: string, reach: number): BufferGeometry {
  const line = [
    [0.4, 0],
    [0.75, -0.05],
    [reach, 0.12],
    [reach, 0.18],
    [0.75, 0.04],
    [0.4, 0.3],
  ].map(([radius = 0, height = 0]) => new Vector2(radius, height));

  // Leaning back, because the camera is high and would only see the hat.
  return createPart(new LatheGeometry(line, 22).rotateX(-0.42), tone, [0, 1.62, -0.12], 0.7);
}

function createStoneParts(): BufferGeometry[] {
  const moss = SIDES.flatMap((side) => [
    createPart(new IcosahedronGeometry(0.42, 1).scale(1, 0.6, 1), "#8fc22f", [
      side * 0.74,
      1.44,
      0.12,
    ]),
    createPart(new IcosahedronGeometry(0.26, 1).scale(1, 0.7, 1), "#a9d63c", [
      side * 0.93,
      1.16,
      0.24,
    ]),
  ]);

  return [
    ...moss,
    ...createEyes({ white: "#ff8a1f", iris: "#ffd23d" }),
    createPart(new BoxGeometry(1.02, 0.18, 0.2), "#a7b0c6", [0, EYE_HEIGHT + 0.27, 0.86]),
    createMouth(INK, 0.4, 0.16),
    ...createTeeth("#f0e6cf", [-0.23, 0, 0.23], -0.04),
  ];
}

function createMudParts(): BufferGeometry[] {
  const drips = [-0.62, -0.3, 0.34, 0.66].map((turn, index) =>
    createPart(
      new CapsuleGeometry(0.09, 0.22 + (index % 2) * 0.16, 4, 8),
      "#5a371d",
      [Math.sin(turn) * 1, 0.42, Math.cos(turn) * 1],
      0.5,
    ),
  );

  return [
    ...drips,
    createPart(
      new CylinderGeometry(0.98, 0.9, 0.09, 24, 1, false, 0.5, 5.5).rotateX(-0.35),
      "#86bd3b",
      [0, EGG_METERS - 0.06, -0.14],
      0.7,
    ),
    ...createEyes({ white: "#fff4dd", iris: "#e8781f" }),
    createMouth("#e2606a", 0.5, 0.19),
  ];
}

function createGoldParts(): BufferGeometry[] {
  return [
    createBrim("#7c4322", 1.24),
    createPart(
      new CylinderGeometry(0.17, 0.17, 0.08, 16).rotateX(Math.PI / 2),
      "#ffd23d",
      [0, 1.98, 0.5],
      0.9,
    ),
    createPart(
      new TorusGeometry(0.93, 0.13, 8, 24).rotateX(Math.PI / 2),
      "#e0303c",
      [0, 0.5, 0],
      0.6,
    ),
    ...createEyes({ white: "#fff4dd", iris: "#d86a14" }),
    createMouth(INK, 0.3, 0.1),
    ...createTeeth("#fffaf0", [0.12], 0.02),
  ];
}

function createQueenParts(): BufferGeometry[] {
  const petals = Array.from({ length: 9 }, (_, index) => {
    const turn = (index / 9) * Math.PI * 2;

    return createPart(
      new ConeGeometry(0.24, 0.72, 5).scale(1, 1, 0.45).rotateX(0.62).rotateY(turn),
      index % 2 === 0 ? "#b04bc4" : "#8f35a6",
      [Math.sin(turn) * 0.72, 1.66, Math.cos(turn) * 0.72],
      (index % 5) / 6,
    );
  });

  return [
    ...petals,
    ...createSpikes("#f2e3a8", 22, 0.4),
    ...createEyes({ white: "#fbf3ff", iris: "#8a4bb0", size: 0.15 }),
    createMouth("#7a2350", 0.22, 0.06),
  ];
}

function createCrabParts(): BufferGeometry[] {
  const claws = SIDES.flatMap((side) => [
    createPart(new SphereGeometry(0.36, 14, 10).scale(0.8, 1.15, 0.75), "#ee4a26", [
      side * 1.02,
      0.72,
      0.52,
    ]),
    createPart(new ConeGeometry(0.17, 0.5, 8).rotateZ(side * 0.35), "#ff7a4d", [
      side * 1.2,
      1.2,
      0.56,
    ]),
    createPart(new ConeGeometry(0.13, 0.42, 8).rotateZ(side * -0.4), "#ff7a4d", [
      side * 0.88,
      1.18,
      0.6,
    ]),
  ]);
  const stalks = SIDES.map((side) =>
    createPart(new CapsuleGeometry(0.07, 0.42, 4, 8), "#d53c1c", [side * 0.3, 1.72, 0.62]),
  );

  return [
    ...claws,
    ...stalks,
    ...createEyes({
      white: "#ffffff",
      iris: "#5b4a40",
      size: 0.22,
      height: 2.06,
      aside: 0.31,
      front: 0.62,
    }),
    createMouth(INK, 0.4, 0.13),
    ...createTeeth("#fffaf0", [-0.13, 0.13], 0.07),
  ];
}

function createCactusParts(): BufferGeometry[] {
  const studs = [-0.6, 0, 0.6].map((turn) =>
    createPart(
      new SphereGeometry(0.11, 10, 8),
      "#ffc535",
      [Math.sin(turn) * 0.98, 1.62 + Math.cos(turn) * 0.46, Math.cos(turn) * 0.86],
      0.8,
    ),
  );

  return [
    createBrim("#9a4f24", 1.16),
    ...studs,
    ...createSpikes("#fbeec4", 26, 0.26),
    ...createEyes({ white: "#fff4dd", iris: "#5b3a20" }),
    createMouth(INK, 0.32, 0.1),
  ];
}

/** What each boss puts on the bark, so everybody knows whose it is. */
export const BARK_PARTS: Readonly<Record<MiniBossKind, () => BufferGeometry[]>> = {
  stoneCashew: createStoneParts,
  mudCashew: createMudParts,
  goldCashew: createGoldParts,
  queenNut: createQueenParts,
  crabCashew: createCrabParts,
  cactusCashew: createCactusParts,
};
