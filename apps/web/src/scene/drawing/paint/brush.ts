import { DoubleSide } from "three";
import { float, fwidth, mx_noise_float, smoothstep, vec2 } from "three/tsl";
import {
  MeshBasicNodeMaterial,
  type MeshBasicNodeMaterialParameters,
  type Node,
} from "three/webgpu";

/** Paint that shines by itself and hides nothing, for light, wind and the trail of a blade. */
export function createGlowPaint(paint: MeshBasicNodeMaterialParameters): MeshBasicNodeMaterial {
  return new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true, // the back and the front together, because both are the same light
    ...paint,
  });
}

/** From 0 to 1, like the hairs of a brush, big and small. */
export function brushNoise(place: Node<"vec2">): Node<"float"> {
  return mx_noise_float(place)
    .mul(0.6)
    .add(mx_noise_float(place.mul(2.3).add(17)).mul(0.3))
    .add(0.5);
}

/** 1 where the value is more than the limit, with a border of one pixel instead of teeth. */
export function past(value: Node<"float">, limit: number): Node<"float"> {
  return smoothstep(limit, float(limit).add(fwidth(value)).add(0.0001), value);
}

/** A thin circle around the middle. */
export function ring(
  reach: Node<"float">,
  place: Node<"float">,
  width: Node<"float">,
): Node<"float"> {
  return past(width.sub(reach.sub(place).abs()), 0);
}

/** The point of a circle at an angle, to read a noise around it without a seam. */
export function onCircle(angle: Node<"float">): Node<"vec2"> {
  return vec2(angle.cos(), angle.sin());
}
