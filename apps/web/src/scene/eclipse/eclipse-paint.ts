import type { Node } from "three/webgpu";

/** The same few colors in everything that the moon and the eclipse do. */
export const ECLIPSE = {
  black: "#0d0518",
  ink: "#2a1152",
  deep: "#5a1fd0",
  violet: "#9550ff",
  pale: "#c49bff",
  light: "#f5eeff",
  silver: "#dfe3f5",
} as const;

/** More than 0 inside a star of four long points, which has this reach. */
export function drawFourStar(spot: Node<"vec2">, reach: number): Node<"float"> {
  const { x, y } = spot.abs().div(reach).max(0.0001).sqrt();

  return x.add(y).oneMinus();
}
