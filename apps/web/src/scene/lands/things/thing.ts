import type { Placement } from "@nelcota/game";
import { type BufferGeometry, Group, type Material } from "three";

import { byChunk, createInstances, placeMatrix } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";

/** One drawing of a thing that is made here, and not in a file. */
export interface ThingPart {
  readonly geometry: BufferGeometry;
  readonly material: Material;
  /** Leaves have no line around them, because the wind would take them out of it. */
  readonly hasOutline?: boolean;
  /** Each copy takes the next one, over its own colors. */
  readonly tones?: readonly string[];
}

/** Draws the same thing in every place of the list. */
export function createThings(parts: readonly ThingPart[], places: readonly Placement[]): Group {
  const things = new Group();

  for (const chunk of byChunk([...places])) {
    const matrices = chunk.map(placeMatrix);

    for (const { geometry, material, hasOutline = true, tones = [] } of parts) {
      things.add(createInstances({ geometry, material, tones }, matrices));

      if (hasOutline) {
        things.add(createOutlines(geometry, matrices));
      }
    }
  }

  return things;
}
