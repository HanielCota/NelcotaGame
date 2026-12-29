import type { Texture } from "three";
import { smoothstep, texture } from "three/tsl";
import type { MeshToonNodeMaterial } from "three/webgpu";

import { createToonPaint } from "../drawing/paint/toon";
import { runeLight } from "./rune-light";

/** The runes are the only warm color of the stone, so the paint itself tells where the light is. */
export function createRunePaint(map: Texture | null): MeshToonNodeMaterial {
  if (map === null) {
    throw new Error("A standing stone needs its painted texture.");
  }

  const color = texture(map);
  const warmth = color.r.sub(color.g).div(color.r.max(0.02));
  const isRune = smoothstep(0.52, 0.62, warmth).mul(smoothstep(0.18, 0.34, color.r));

  return createToonPaint({ map, emissiveNode: runeLight.mul(isRune) });
}
