import { attribute } from "three/tsl";
import type { MeshBasicNodeMaterial, MeshBasicNodeMaterialParameters } from "three/webgpu";

import { createGlowPaint } from "../drawing/paint/brush";

/** The colors of everything that the paper angel folds. */
export const PAPER = {
  white: "#ffffff",
  cream: "#fbf4e2",
  shade: "#cdd6ec",
  fold: "#93a3c8",
  ink: "#1b2140",
  seal: "#d9303c",
  fire: "#ff9a24",
  light: "#ffe9a3",
} as const;

/** White paper is as clear at night as by day, or nobody would see the sheets. */
export function createPaperPaint(
  more: MeshBasicNodeMaterialParameters = {},
): MeshBasicNodeMaterial {
  return createGlowPaint({
    transparent: false,
    depthWrite: true,
    colorNode: attribute<"vec3">("color", "vec3"),
    ...more,
  });
}

/** From 0 to 1, always the same for the same name, so a sheet stays where it was in the last picture. */
export function chanceOf(name: string, more = 0): number {
  let sum = 7 + more * 131;

  for (const letter of name) {
    sum = (sum * 31 + (letter.codePointAt(0) ?? 0)) % 100_003;
  }

  return (Math.sin(sum) * 43_758.5453 + 43_759) % 1;
}
