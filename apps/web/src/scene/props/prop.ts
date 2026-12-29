import type { Placement } from "@nelcota/game";
import { Group, type Texture } from "three";
import type { MeshToonNodeMaterial } from "three/webgpu";

import { byChunk, createInstances, placeMatrix } from "../drawing/instances";
import { loadModel } from "../drawing/model";
import { createOutlines } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

export type ModelPaint = (map: Texture | null) => MeshToonNodeMaterial;

const plainPaint: ModelPaint = (map) => createToonPaint({ map });

/** Loads a model once and draws it in every place of the list. */
export async function createProp(
  url: string,
  places: Placement[],
  createPaint = plainPaint,
): Promise<Group> {
  const { geometry, map } = await loadModel(url);
  const material = createPaint(map);
  const prop = new Group();

  for (const chunk of byChunk(places)) {
    const matrices = chunk.map(placeMatrix);

    prop.add(createOutlines(geometry, matrices), createInstances({ geometry, material }, matrices));
  }

  return prop;
}
