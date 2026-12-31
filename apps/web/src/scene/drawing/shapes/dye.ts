import { BufferAttribute, type BufferGeometry, Color, Vector3 } from "three";

/** One color, or the color of each corner. */
export type Dye = string | ((corner: Vector3) => string);

/** Paints the corners of a shape, so many colors are still a single drawing. */
export function dye(shape: BufferGeometry, tone: Dye): BufferGeometry {
  const plain = shape.index === null ? shape : shape.toNonIndexed();
  const positions = plain.getAttribute("position");
  const colors = new Float32Array(positions.count * 3);
  const color = new Color();
  const corner = new Vector3();

  for (let index = 0; index < positions.count; index += 1) {
    corner.fromBufferAttribute(positions, index);
    color.set(typeof tone === "string" ? tone : tone(corner)).toArray(colors, index * 3);
  }

  return plain.setAttribute("color", new BufferAttribute(colors, 3));
}
