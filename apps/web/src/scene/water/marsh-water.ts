import { mix, mx_noise_float, sin, smoothstep, time, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import type { WaterPoint } from "./clear-water";
import { bend, carry, type WaterPattern } from "./water-pattern";

const LEAF_REPEATS = 0.42; // for each meter

/** Still and green, with the sky on it and small round leaves that gather near the shore. */
export function paintMarshWater(
  { place, away, current }: WaterPoint,
  { light, foam }: WaterPattern,
): Node<"vec3"> {
  const bent = place.add(bend(place));
  const shallow = mix(paint("#6d6a48"), paint("#4fa08a"), smoothstep(0, 0.45, away));
  const still = mix(shallow, paint("#23776f"), smoothstep(0.35, 1.5, away));
  const sky = mx_noise_float(bent.mul(vec2(0.35, 0.95)).add(vec2(time.mul(0.04), 0)));
  const lit = mix(still, paint("#8fd3bd"), smoothstep(0.1, 0.45, sky).mul(0.45));
  const net = light(bent.mul(0.2)).mul(0.05);

  // The holes of the foam are round and of every size, just like floating leaves.
  const drift = vec2(sin(time.mul(0.25)), sin(time.mul(0.19))).mul(0.05);
  const holes = carry(place.add(drift), current.mul(0.25), (at) => foam(at.mul(LEAF_REPEATS)));
  const gathered = smoothstep(-0.02, 0.4, mx_noise_float(place.mul(0.4).add(5)));
  const border = gathered.mul(0.5).sub(0.02); // the leaves get smaller away from the others
  const leaf = smoothstep(border.sub(0.08), border, holes).oneMinus();
  const top = smoothstep(border.sub(0.2), border.sub(0.12), holes).oneMinus();
  const edge = sin(time.mul(0.8).add(place.x)).mul(0.015).add(0.06);
  const rim = smoothstep(edge.mul(0.5), edge, away).oneMinus().mul(0.35);

  const open = mix(lit.add(net), paint("#d6efd9"), rim);

  return mix(open, mix(paint("#4d8a35"), paint("#86b944"), top), leaf);
}
