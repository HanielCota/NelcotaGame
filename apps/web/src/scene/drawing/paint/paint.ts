import { Color } from "three";
import { vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

/** A color from its code, ready to mix inside a material. */
export function paint(code: string): Node<"vec3"> {
  const { r, g, b } = new Color(code);

  return vec3(r, g, b);
}
