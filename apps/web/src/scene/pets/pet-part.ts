import { type BufferGeometry, Group, Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../drawing/instances";
import { createOutlines, THIN_OUTLINE } from "../drawing/paint/outline";
import { createToonPaint } from "../drawing/paint/toon";

/** Where a part turns, from the feet of the pet. */
type Joint = readonly [x: number, y: number, z: number];

const HERE = [new Matrix4()];
const paint = createToonPaint({ vertexColors: true });

/** One part of a pet, which turns around its own joint. The shapes are measured from there. */
export function createPart(shapes: BufferGeometry[], [x, y, z]: Joint): Group {
  const geometry = mergeGeometries(shapes);
  const part = new Group().add(
    createOutlines(geometry, HERE, THIN_OUTLINE),
    createInstances({ geometry, material: paint }, HERE),
  );

  part.position.set(x, y, z);

  return part;
}
