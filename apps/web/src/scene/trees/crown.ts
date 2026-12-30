import { DoubleSide, MathUtils, Matrix4, type Object3D, Vector3 } from "three";
import { attribute, positionGeometry, positionLocal } from "three/tsl";
import type { MeshToonNodeMaterial } from "three/webgpu";

import { createInstances } from "../drawing/instances";
import { windPush } from "../drawing/motion/wind";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";
import { seasonLeaves } from "../drawing/season";
import { APPLE_COLORS, createApple, createNut, NUT_COLOR } from "./cashew-fruit";
import { createLeafRosette } from "./leaf-rosette";

const FRUIT_DROP_METERS = 0.12;
const FRUIT_REACH_METERS = 0.72;
const FRUIT_SCALE = 1.5;
const FRUIT_TILT = -0.75; // shows the nut, which would hide below the fruit
const SWAY_METERS = 0.07;

export interface CrownPlan {
  /** Where the bunches of leaves are born, and to which side they open. */
  leaves: Matrix4[];
  /** The ends of the branches that may hold a fruit. */
  fruitTips: Matrix4[];
  /** From 0 to 1. */
  fruitChance: number;
  /** 1 is a common tree. */
  size: number;
}

/** A number that belongs to that place, so two trees never look the same. */
function randomAt(matrix: Matrix4, key: number): number {
  const place = new Vector3().setFromMatrixPosition(matrix);

  return MathUtils.seededRandom(
    Math.round(Math.abs(place.x * 971 + place.y * 577 + place.z * 353)) + key * 100_003,
  );
}

function createLeafMaterial(): MeshToonNodeMaterial {
  const sway = positionGeometry.xz.length().mul(SWAY_METERS);

  return createToonPaint({
    colorNode: seasonLeaves(attribute<"vec3">("color", "vec3")),
    side: DoubleSide,
    positionNode: positionLocal.add(windPush(sway, positionLocal)),
  });
}

function placeLeaves({ leaves, size }: CrownPlan): Matrix4[] {
  return leaves.map((tip) => {
    const scale = MathUtils.lerp(0.85, 1.15, randomAt(tip, 1)) * size;

    return tip
      .clone()
      .multiply(new Matrix4().makeRotationY(randomAt(tip, 2) * Math.PI * 2))
      .scale(new Vector3(scale, scale, scale));
  });
}

function placeFruits({ fruitTips, fruitChance, size }: CrownPlan): Matrix4[] {
  const scale = FRUIT_SCALE * size;

  return fruitTips
    .filter((tip) => randomAt(tip, 3) < fruitChance)
    .map((tip) => {
      // The camera never turns, so the fruits hang on the side of the leaves that it sees.
      const around = MathUtils.lerp(-1.1, 1.1, randomAt(tip, 4));
      const hanging = new Vector3(Math.sin(around), 0, Math.cos(around))
        .multiplyScalar(FRUIT_REACH_METERS * size)
        .add(new Vector3(0, -FRUIT_DROP_METERS * size, 0))
        .add(new Vector3().setFromMatrixPosition(tip));

      return new Matrix4()
        .makeRotationY(around)
        .multiply(new Matrix4().makeRotationX(FRUIT_TILT))
        .scale(new Vector3(scale, scale, scale))
        .setPosition(hanging);
    });
}

/** Draws the leaves and the fruits of one tree, or of some trees that stand together. */
export type CrownPainter = (plan: CrownPlan) => Object3D[];

/** Prepares the shapes and the paints once, for every crown of the same kind of tree. */
export function createCrownPainter(): CrownPainter {
  const rosette = { geometry: createLeafRosette(), material: createLeafMaterial() };
  const nut = { geometry: createNut(), material: createToonPaint({ color: NUT_COLOR }) };
  const apple = { geometry: createApple(), material: createToonPaint({}), tones: APPLE_COLORS };

  return (plan) => {
    const fruits = placeFruits(plan);

    return [
      createInstances(rosette, placeLeaves(plan)),
      createOutlines(apple.geometry, fruits),
      createInstances(nut, fruits),
      createInstances(apple, fruits),
    ];
  };
}
