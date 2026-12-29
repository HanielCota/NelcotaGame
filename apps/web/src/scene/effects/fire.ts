import { CAMPFIRE } from "@nelcota/game";
import { type InstancedMesh, SphereGeometry, Vector3 } from "three";
import {
  float,
  instanceIndex,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  time,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import { createSwarm } from "../drawing/swarm";

const FLAMES = 5;
const FLAME_METERS = 1.15;

/** Round drops of fire that stretch, bend and shrink, each one at its own moment. */
export function createFire(): InstancedMesh {
  const number = float(instanceIndex);
  const beat = time.mul(5.2).add(number.mul(2.1));
  const height = sin(beat).mul(0.16).add(1).mul(number.mul(-0.13).add(1));
  const up = positionGeometry.y; // from 0 at the logs to 1 at the point
  const width = up.oneMinus().pow(0.7).mul(0.34);
  const around = number.mul(2.4);
  const lean = sin(beat.mul(0.7).add(up.mul(3)))
    .mul(up)
    .mul(0.13);

  const place = vec3(
    positionGeometry.x.mul(width).add(sin(around).mul(0.15)).add(lean),
    up.mul(height).mul(FLAME_METERS).add(0.22),
    positionGeometry.z.mul(width).add(sin(around.add(1.6)).mul(0.15)),
  );
  const hot = smoothstep(0.22, 0.62, up).oneMinus();

  return createSwarm({
    geometry: new SphereGeometry(1, 12, 10).scale(1, 0.5, 1).translate(0, 0.5, 0),
    material: new MeshBasicNodeMaterial({
      colorNode: mix(paint("#f26a1b"), paint("#ffc93f"), hot),
      positionNode: place.add(vec3(CAMPFIRE.x, 0, CAMPFIRE.z)),
    }),
    count: FLAMES,
    middle: new Vector3(CAMPFIRE.x, FLAME_METERS / 2, CAMPFIRE.z),
    radius: FLAME_METERS * 1.5,
  });
}
