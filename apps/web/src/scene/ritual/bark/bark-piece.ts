import { BufferAttribute, type BufferGeometry, Vector3 } from "three";

import { type Dye, dye } from "../../drawing/shapes/dye";

/** Where a piece of the bark opens from, which the paint reads. */
export const CENTER_ATTRIBUTE = "center";

/** From 0, the first piece to fall, to 1, the last one, which the paint reads. */
export const ORDER_ATTRIBUTE = "order";

export type Where = readonly [x: number, y: number, z: number];

/** Marks a shape as one piece, which moves as a whole. Everything that joins it needs the same marks. */
export function markPiece(
  shape: BufferGeometry,
  { x, y, z }: Vector3,
  order: number,
): BufferGeometry {
  const { count } = shape.getAttribute("position");
  const centers = new Float32Array(count * 3);

  for (let index = 0; index < count; index += 1) {
    centers.set([x, y, z], index * 3);
  }

  return shape
    .setAttribute(CENTER_ATTRIBUTE, new BufferAttribute(centers, 3))
    .setAttribute(ORDER_ATTRIBUTE, new BufferAttribute(new Float32Array(count).fill(order), 1));
}

/** What a boss puts on its bark, such as an eye or a hat. The face is the last thing to break. */
export function createPart(
  shape: BufferGeometry,
  tone: Dye,
  [x, y, z]: Where,
  order = 0.95,
): BufferGeometry {
  return markPiece(dye(shape, tone).translate(x, y, z), new Vector3(x, y, z), order);
}
