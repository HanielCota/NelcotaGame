import { type BufferGeometry, Color, MathUtils, Vector3 } from "three";
import { float, positionLocal } from "three/tsl";
import type { MeshLambertNodeMaterial } from "three/webgpu";

import { windPush } from "../drawing/motion/wind";
import { createFlatPaint } from "../drawing/paint/toon";
import { PaintedShape } from "../drawing/shapes/painted-shape";

export interface FlowerKind {
  petal: string;
  heart: string;
  petals: number;
  radius: number;
  /** How much of the flower the heart takes, from 0 to 1. */
  heartSize: number;
}

const PETAL_STEPS = [
  [0, 0],
  [0.45, 0.5],
  [0.85, 0.42],
  [1, 0],
] as const;
const PETAL_WIDTH = 1.5;

/** One flower seen from above, with the petals a little up at their ends. */
function addFlower(shape: PaintedShape, kind: FlowerKind, middle: Vector3): void {
  const petal = new Color(kind.petal);
  const heart = new Color(kind.heart);
  const half = Math.PI / kind.petals;
  const rim = kind.radius * kind.heartSize;
  const top = middle.clone().setY(middle.y + kind.radius * 0.37);

  const rimAt = (angle: number): Vector3 =>
    middle
      .clone()
      .add(new Vector3(Math.cos(angle) * rim, kind.radius * 0.26, Math.sin(angle) * rim));

  for (let index = 0; index < kind.petals; index += 1) {
    const angle = index * half * 2;
    const at = (along: number, side: number): Vector3 => {
      const turned = angle + side * half * PETAL_WIDTH;

      return middle
        .clone()
        .add(
          new Vector3(
            Math.cos(turned) * along * kind.radius,
            along * kind.radius * 0.2,
            Math.sin(turned) * along * kind.radius,
          ),
        );
    };

    PETAL_STEPS.slice(1).forEach(([along, wide], step) => {
      const [before, wideBefore] = PETAL_STEPS[step] ?? [0, 0];

      shape.addQuad(
        [at(before, wideBefore), at(before, -wideBefore)],
        [at(along, wide), at(along, -wide)],
        petal,
      );
    });

    shape.addTriangle([top, rimAt(angle + half * 2), rimAt(angle)], heart);
  }
}

/** Some flowers close together, each one at its own height. */
export function createBunch(kind: FlowerKind, flowers: number, key: number): BufferGeometry {
  const shape = new PaintedShape();

  for (let flower = 0; flower < flowers; flower += 1) {
    const angle = flower * 2.4;
    const away = 0.09 + flower * 0.055;
    const height = 0.24 + MathUtils.seededRandom(key * 100 + flower) * 0.14;

    addFlower(shape, kind, new Vector3(Math.cos(angle) * away, height, Math.sin(angle) * away));
  }

  return shape.build();
}

export function createPetalPaint(swayMeters: number): MeshLambertNodeMaterial {
  return createFlatPaint({
    vertexColors: true,
    positionNode: positionLocal.add(windPush(float(swayMeters), positionLocal)),
  });
}
