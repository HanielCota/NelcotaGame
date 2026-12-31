import { type BufferGeometry, Group, Matrix4 } from "three";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";

const HERE = [new Matrix4()];

/** One piece of a single color, with the outline of everything in the game. */
export function createPiece(geometry: BufferGeometry, color: string): Group {
  const material = createToonPaint({ color });

  return new Group().add(
    createOutlines(geometry, HERE),
    createInstances({ geometry, material }, HERE),
  );
}
