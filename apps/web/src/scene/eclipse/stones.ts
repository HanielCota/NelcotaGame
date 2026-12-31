import { DodecahedronGeometry, InstancedMesh } from "three";
import { mix, normalWorld, step, vec3 } from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { paint } from "../drawing/paint/paint";

/** Little stones that the void takes from the ground. Who asks for them puts each one in its place. */
export function createStones(count: number): InstancedMesh {
  const lit = normalWorld.dot(vec3(-0.4, 0.75, 0.5).normalize());
  const stones = new InstancedMesh(
    new DodecahedronGeometry(0.1),
    new MeshBasicNodeMaterial({
      transparent: true, // only to be drawn after the night
      colorNode: mix(
        mix(paint("#4b3f6b"), paint("#85779f"), step(0.05, lit)),
        paint("#cdbfe6"),
        step(0.7, lit),
      ),
    }),
    count,
  );

  stones.renderOrder = DRAW_ORDER.effect;
  stones.frustumCulled = false;

  return stones;
}
