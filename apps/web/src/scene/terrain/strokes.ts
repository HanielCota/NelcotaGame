import { mx_noise_float, positionWorld, smoothstep, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

const place = positionWorld.xz;

/** Slow waves for the big patches of paint, and fast ones to break the edges. */
export const patches = mx_noise_float(place.mul(0.17));
export const smallPatches = mx_noise_float(place.mul(0.55).add(31));

/** Long and thin, like the marks of a brush that goes from side to side. */
export const brush = mx_noise_float(place.mul(vec2(0.9, 2.6)).add(57));

export const crumbs = mx_noise_float(place.mul(4.2).add(12));

/** Thin lines that cross each other: 0 in the middle of one, and more away from it. */
export const cracks = mx_noise_float(place.mul(0.62).add(83))
  .abs()
  .min(mx_noise_float(place.mul(0.85).add(140)).abs().add(0.012));

/** A border as sharp as a brush stroke, without becoming a staircase. */
export function stroke(value: Node<"float">, edge: number, softness = 0.05): Node<"float"> {
  return smoothstep(edge - softness, edge + softness, value);
}
