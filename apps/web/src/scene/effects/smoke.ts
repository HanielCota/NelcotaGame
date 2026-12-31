import type { GroundPoint, Placement } from "@nelcota/game";
import { IcosahedronGeometry, type InstancedMesh, Vector3 } from "three";
import { float, instanceIndex, positionGeometry, sin, time, vec3 } from "three/tsl";
import { MeshLambertNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { placeMatrix } from "../drawing/instances";
import { createSwarm } from "../drawing/swarm";

const PUFFS = 5;
const RISE_METERS = 3.4;

/** The top of the chimney, measured from the feet of the house. */
const CHIMNEY = new Vector3(-1.8, 6.4, -0.95);
const OVER_THE_FIRE_METERS = 1.7;

/** Round puffs that leave one place, grow, and shrink until they are gone. */
function createPuffs(from: Vector3, size: number): InstancedMesh {
  const age = time.mul(0.14).add(float(instanceIndex).div(PUFFS)).fract();
  const radius = sin(age.mul(Math.PI))
    .mul(0.36 * size)
    .mul(age.add(0.45));
  const drift = vec3(age.mul(age).mul(1.5), age.mul(RISE_METERS), sin(age.mul(5)).mul(0.18));

  const puffs = createSwarm({
    geometry: new IcosahedronGeometry(1, 3),
    material: new MeshLambertNodeMaterial({
      color: "#fbf3e2",
      emissive: "#8d8474",
      positionNode: positionGeometry
        .mul(radius)
        .add(drift.mul(size))
        .add(vec3(from.x, from.y, from.z)),
    }),
    count: PUFFS,
    middle: from.clone().add(new Vector3(0.7 * size, (RISE_METERS / 2) * size, 0)),
    radius: RISE_METERS * size,
  });

  puffs.renderOrder = DRAW_ORDER.smoke;

  return puffs;
}

/** Someone is cooking at home, and the fire of the village is always lit. */
export function createSmoke(house: Placement, fire: GroundPoint): InstancedMesh[] {
  const chimney = CHIMNEY.clone().applyMatrix4(placeMatrix(house));
  const overTheFire = new Vector3(fire.x, OVER_THE_FIRE_METERS, fire.z);

  return [createPuffs(chimney, 1), createPuffs(overTheFire, 0.55)];
}
