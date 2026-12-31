import { type BufferGeometry, Color, Vector3 } from "three";

import { PaintedShape } from "../drawing/shapes/painted-shape";
import { PAPER } from "./paper-look";

type Corner = readonly [x: number, y: number];

const INK = new Color(PAPER.ink);
const WHITE = new Color(PAPER.white);
const SHADE = new Color(PAPER.shade);
const SEAL = new Color(PAPER.seal);

/** The paper is this much before the ink that goes around it, on both faces. */
const LAYER = 0.012;
const SEAL_CORNERS = 12;

/** A flat piece between its corners and its middle, with one color for each half of a corner. */
function addFan(
  shape: PaintedShape,
  corners: readonly Corner[],
  { depth, size, tones }: { depth: number; size: number; tones: readonly [Color, Color] },
): void {
  corners.forEach(([x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % corners.length] ?? [x, y];

    shape.addTriangle(
      [
        new Vector3(0, 0, depth),
        new Vector3(x * size, y * size, depth),
        new Vector3(nextX * size, nextY * size, depth),
      ],
      index % 2 === 0 ? tones[0] : tones[1],
    );
  });
}

/** The same on both faces: a border of ink, and the paper inside it. */
function addPaper(shape: PaintedShape, corners: readonly Corner[], inside: number): void {
  addFan(shape, corners, { depth: 0, size: 1, tones: [INK, INK] });

  for (const depth of [LAYER, -LAYER]) {
    addFan(shape, corners, { depth, size: inside, tones: [WHITE, SHADE] });
  }
}

function addSeal(shape: PaintedShape, radius: number): void {
  const circle = Array.from({ length: SEAL_CORNERS }, (_, index): Corner => {
    const angle = (index / SEAL_CORNERS) * Math.PI * 2;

    return [Math.sin(angle), Math.cos(angle)];
  });

  for (const depth of [LAYER * 2, -LAYER * 2]) {
    addFan(shape, circle, { depth, size: radius, tones: [SEAL, SEAL] });
  }
}

/** A star of four points with a red seal in the middle. It is flat, and 2 from point to point. */
export function createStarShape(): BufferGeometry {
  const shape = new PaintedShape();
  const corners = Array.from({ length: 8 }, (_, index): Corner => {
    const angle = (index / 8) * Math.PI * 2;
    const far = index % 2 === 0 ? 1 : 0.4;

    return [Math.sin(angle) * far, Math.cos(angle) * far];
  });

  addPaper(shape, corners, 0.78);
  addSeal(shape, 0.17);

  return shape.build();
}

/** A long sheet that stands on its lower side, 1 high, with the seal that makes it blow up. */
export function createSealedSheet(): BufferGeometry {
  const shape = new PaintedShape();

  addPaper(
    shape,
    [
      [-0.32, -0.5],
      [-0.32, 0.5],
      [0.32, 0.5],
      [0.32, -0.5],
    ],
    0.86,
  );
  addSeal(shape, 0.19);

  return shape.build().translate(0, 0.5, 0);
}

/** One of the many sheets that fly around. It is 0.3 meters long. */
export function createLooseSheet(): BufferGeometry {
  const shape = new PaintedShape();

  addPaper(
    shape,
    [
      [-0.1, -0.15],
      [-0.1, 0.15],
      [0.1, 0.15],
      [0.1, -0.15],
    ],
    0.8,
  );

  return shape.build();
}

/** A feather folded along its middle, from its root, at y 0, to its point, at y 1. */
export function createFeatherShape(): BufferGeometry {
  const shape = new PaintedShape();
  const side: readonly Corner[] = [
    [0.12, 0],
    [0.5, 0.34],
    [0.42, 0.78],
  ];
  const middle = 0.48;

  for (const [way, tone] of [
    [1, WHITE],
    [-1, SHADE],
  ] as const) {
    const edge = [[0, 0] as const, ...side, [0, 1] as const].map(
      ([x, y]) => new Vector3(x * way, y, 0),
    );

    edge.slice(1).forEach((point, index) => {
      const before = edge[index] ?? point;
      const heart = new Vector3(0, middle, 0);

      shape.addTriangle([heart, before, point], INK);

      for (const depth of [LAYER, -LAYER]) {
        const [one, other] = [before, point].map(
          (corner) => new Vector3(corner.x * 0.82, middle + (corner.y - middle) * 0.9, depth),
        );

        if (one !== undefined && other !== undefined) {
          shape.addTriangle([heart.clone().setZ(depth), one, other], tone);
        }
      }
    });
  }

  return shape.build();
}

/** A small explosion drawn with three flat stars, one inside the other. It is 2 wide. */
export function createPopShape(): BufferGeometry {
  const shape = new PaintedShape();
  const points = 9;
  const corners = Array.from({ length: points * 2 }, (_, index): Corner => {
    const angle = (index / (points * 2)) * Math.PI * 2;
    const far = index % 2 === 0 ? 1 : 0.58;

    return [Math.sin(angle) * far, Math.cos(angle) * far];
  });

  for (const [layer, tone] of [PAPER.seal, PAPER.fire, PAPER.light, PAPER.white].entries()) {
    const color = new Color(tone);

    addFan(shape, corners, { depth: layer * 0.02, size: 1 - layer * 0.24, tones: [color, color] });
  }

  return shape.build();
}
