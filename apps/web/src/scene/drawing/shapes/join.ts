import type { BufferGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * Makes one shape of many, whatever each one is made of. They keep only their colors, because a
 * place in a picture means nothing in a shape that has none.
 */
export function joinShapes(shapes: readonly BufferGeometry[]): BufferGeometry {
  return mergeGeometries(
    shapes.map((shape) => {
      const plain = shape.index === null ? shape : shape.toNonIndexed();

      return plain.deleteAttribute("uv");
    }),
  );
}
