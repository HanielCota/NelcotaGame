import type { GroundPoint } from "@nelcota/game";
import { Color } from "three";
import { fract, mix, positionWorld, sin, smoothstep, time, uniform, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import { brush, cracks, crumbs, patches, smallPatches, stroke } from "./strokes";

/** From the middle to the end of the floor, and to where nothing is seen anymore, in meters. */
const FLOOR = 14.3;
const NOTHING = 23;

const RING_METERS = 1.35;

/** The light under the wood, which tells the part of the last fight. Black when it sleeps. */
export const heartGlow = uniform(new Color(0));

/** The rings of the years of the tree, seen from inside of it. */
export function paintHeart({ x, z }: GroundPoint): {
  ground: Node<"vec3">;
  glow: Node<"vec3">;
} {
  const reach = positionWorld.xz.sub(vec2(x, z)).length();
  const year = fract(reach.add(smallPatches.mul(0.8)).div(RING_METERS));
  const wood = mix(paint("#6d452e"), paint("#855a3a"), stroke(year, 0.5, 0.12));
  const worn = mix(wood, paint("#9a6c47"), stroke(brush, 0.34, 0.05).mul(0.55));
  const lined = mix(worn, paint("#55351f"), stroke(year.sub(0.5).abs(), 0.465, 0.02).mul(0.8));
  const grain = mix(lined, lined.mul(0.88), stroke(crumbs, 0.42, 0.03));
  const floor = mix(paint("#3a221a"), grain, stroke(cracks, 0.012, 0.01));
  const outside = mix(paint("#2a1815"), paint("#050304"), smoothstep(FLOOR, NOTHING, reach));
  const isOutside = stroke(reach.add(smallPatches.mul(0.5)), FLOOR, 0.06);
  const breath = sin(time.mul(1.3).add(reach.mul(0.7)))
    .mul(0.2)
    .add(0.8);
  // Only some of the cracks are deep enough to show the light.
  const deep = smoothstep(0.02, 0.3, patches);
  const vein = smoothstep(0.035, 0.004, cracks).mul(deep).mul(0.75).mul(isOutside.oneMinus());

  return { ground: mix(floor, outside, isOutside), glow: heartGlow.mul(vein).mul(breath) };
}
