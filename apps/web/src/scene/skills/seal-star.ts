import { fract, mix, smoothstep } from "three/tsl";
import type { Node } from "three/webgpu";

const POINTS = 8;

/** The hollow star of the sword of the sky. `reach` is 1 at the border of the blow. */
export function drawSealStar(reach: Node<"float">, angle: Node<"float">): Node<"float"> {
  const points = fract(angle.mul(POINTS / (Math.PI * 2)))
    .sub(0.5)
    .abs()
    .mul(2)
    .pow(3);
  const star = smoothstep(0, 0.02, reach.sub(mix(0.42, 0.74, points))).oneMinus();
  const hollow = smoothstep(0, 0.02, reach.sub(mix(0.36, 0.66, points))).oneMinus();

  return star.sub(hollow);
}
