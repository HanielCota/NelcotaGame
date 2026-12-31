import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createLimb, type Limb } from "../../drawing/shapes/limb";
import type { ThingPart } from "./thing";

const LIMBS: readonly Limb[] = [
  [[0, -0.1, 0], [0.14, 1.05, 0.05], 0.24, 0.17],
  [[0.14, 1.05, 0.05], [-0.12, 2, 0], 0.17, 0.12],
  [[0.14, 1, 0.05], [0.95, 1.85, 0.2], 0.12, 0.08],
  [[0.95, 1.85, 0.2], [1.2, 2.75, 0.05], 0.08, 0.03],
  [[0.95, 1.85, 0.2], [1.65, 2.1, 0.5], 0.06, 0.02],
  [[-0.12, 2, 0], [-0.85, 2.7, -0.2], 0.1, 0.06],
  [[-0.85, 2.7, -0.2], [-1.35, 3.4, 0], 0.06, 0.02],
  [[-0.85, 2.7, -0.2], [-1.5, 2.55, -0.45], 0.05, 0.02],
  [[-0.12, 2, 0], [0.3, 3.1, 0.15], 0.1, 0.05],
  [[0.3, 3.1, 0.15], [0.1, 3.9, 0.3], 0.05, 0.02],
  [[0.3, 3.1, 0.15], [0.8, 3.6, -0.1], 0.05, 0.02],
];

/** A tree of the dry land in the months without rain: only the wood, almost white. */
export function createDryTree(): ThingPart[] {
  return [
    {
      geometry: dye(joinShapes(LIMBS.map(createLimb)), ({ y }) =>
        y < 0.7 ? "#7d6150" : "#a68c78",
      ),
      material: createToonPaint({ vertexColors: true }),
    },
  ];
}
