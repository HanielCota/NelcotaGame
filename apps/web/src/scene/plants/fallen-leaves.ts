import {
  distanceToArea,
  type GroundArea,
  KING_TREE,
  scatter,
  type Spot,
  STONE_CIRCLE,
} from "@nelcota/game";
import { type BufferGeometry, Color, type Group, Vector3 } from "three";

import { createSpread, placeMatrix } from "../drawing/instances";
import { createFlatPaint } from "../drawing/paint/toon";
import { PaintedShape } from "../drawing/shapes/painted-shape";

const COLORS = ["#f0c65f", "#cf8a2f", "#b96a26"] as const;
const LEAF_METERS = 0.17;
const ON_THE_CIRCLE = 0.045; // the last fight needs a clean floor

/** From the King Cashew Tree to the entrance of the stone circle. */
const LEAF_GROUND: GroundArea = {
  x: STONE_CIRCLE.x,
  z: (KING_TREE.z + STONE_CIRCLE.z) / 2 + 2,
  radiusX: 20,
  radiusZ: 26,
};

/** Two halves of a leaf, bent up at the sides, a little above the ground. */
function createLeaf(): BufferGeometry {
  const light = new Color("#ffffff"); // each leaf brings its own tone
  const stem = new Vector3(0, 0.02, -LEAF_METERS);
  const tip = new Vector3(0, 0.05, LEAF_METERS);
  const side = new Vector3(LEAF_METERS * 0.55, 0.06, 0.02);
  const leaf = new PaintedShape();

  leaf.addTriangle([stem, tip, side], light);
  leaf.addTriangle([stem, side.clone().setX(-side.x), tip], light.clone().multiplyScalar(0.85));

  return leaf.build();
}

function falls({ x, z, terrain, chance }: Spot): boolean {
  if (terrain.water < 0.2) {
    return false;
  }

  const fromCircle = distanceToArea(STONE_CIRCLE, x, z);

  return chance < Math.max(terrain.gold * 0.6, fromCircle < 3 ? ON_THE_CIRCLE : 0);
}

export function createFallenLeaves(): Group {
  return createSpread(
    {
      geometry: createLeaf(),
      material: createFlatPaint({ vertexColors: true }),
      castShadow: false,
      tones: COLORS,
    },
    COLORS.flatMap((_, layer) =>
      scatter({ squareMeters: 0.62, key: 41 + layer, within: LEAF_GROUND, accept: falls }),
    ),
    ({ x, z, turn, size }) =>
      // Over the slabs, which are higher than the ground.
      placeMatrix({ x, y: 0.1, z, turn, scale: 0.7 + size * 0.7 }),
  );
}
