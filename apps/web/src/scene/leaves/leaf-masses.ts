import type { Placement } from "@nelcota/game";
import {
  type BufferGeometry,
  IcosahedronGeometry,
  type Material,
  type Matrix4,
  type Object3D,
} from "three";

import { createInstances, createShadowOnly, placeMatrix } from "../drawing/instances";

const shadowShape = new IcosahedronGeometry(1.08, 2); // as wide as a ball with its leaves

interface LeafBall {
  geometry: BufferGeometry;
  material: Material;
}

/** Puts each ball of leaves of a plant around the turn and the size of that plant. */
function massesOf(plants: Placement[], shape: Placement[]): Matrix4[] {
  return plants.flatMap((plant) => {
    const place = placeMatrix(plant);

    return shape.map((ball) =>
      place
        .clone()
        .multiply(placeMatrix({ ...ball, turn: (plant.turn ?? 0) + (ball.scale ?? 0) * 9 })),
    );
  });
}

/** The leaves of many equal plants, with their shadows. */
export function createLeafMasses(
  { geometry, material }: LeafBall,
  plants: Placement[],
  shape: Placement[],
): Object3D[] {
  const places = massesOf(plants, shape);

  return [
    createInstances({ geometry, material, castShadow: false }, places),
    createShadowOnly({ geometry: shadowShape, material }, places),
  ];
}
