import { attribute, float, positionLocal, smoothstep } from "three/tsl";
import type { MeshToonNodeMaterial } from "three/webgpu";

import { windPush } from "../drawing/motion/wind";
import { createToonPaint } from "../drawing/paint/toon";
import { seasonLeaves } from "../drawing/season";
import type { LeafPaint } from "./leaf-ball";

export const GREEN_LEAVES: LeafPaint = { top: "#94bb3a", bottom: "#477a2c", core: "#365f24" };
export const GOLDEN_LEAVES: LeafPaint = { top: "#f0c04c", bottom: "#c07a28", core: "#8a531f" };
export const YELLOW_LEAVES: LeafPaint = { top: "#ffd24a", bottom: "#e39a26", core: "#a8641c" };
export const PINK_LEAVES: LeafPaint = { top: "#ffb3d0", bottom: "#e06f9f", core: "#a34a78" };

/** The higher the leaves are, the more the wind moves them. */
export function createLeafPaint(): MeshToonNodeMaterial {
  const high = smoothstep(float(0.2), float(4), positionLocal.y);

  return createToonPaint({
    colorNode: seasonLeaves(attribute<"vec3">("color", "vec3")),
    positionNode: positionLocal.add(windPush(high.mul(0.09), positionLocal)),
  });
}
