import type { GroundPoint, Placement } from "@nelcota/game";
import { type InstancedMesh, PlaneGeometry, Vector3 } from "three";
import {
  float,
  instanceIndex,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  time,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshLambertNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { placeMatrix } from "../drawing/instances";
import { brushNoise } from "../drawing/paint/brush";
import { createSwarm } from "../drawing/swarm";
import { FACING_CAMERA, TO_CAMERA } from "../view/camera";

const PUFFS = 11;

/** Low enough to be gone before it comes near the camera, which looks from above. */
const RISE_METERS = 2.1;
const WIND_METERS = 1.5;
const RADIUS_METERS = { young: 0.2, old: 0.85 } as const;
const THICKNESS = 0.72;

/** The top of the chimney, measured from the feet of the house. */
const CHIMNEY = new Vector3(-2, 6.4, -1.35);
const OVER_THE_FIRE_METERS = 1.7;

/** Soft puffs that leave one place, open in the wind and thin out until they are gone. */
function createPuffs(from: Vector3, size: number): InstancedMesh {
  const number = float(instanceIndex);
  const age = time.mul(0.14).add(number.div(PUFFS)).fract();
  const radius = mix(RADIUS_METERS.young, RADIUS_METERS.old, age).mul(size);
  const drift = vec3(
    age.mul(age).mul(WIND_METERS),
    age.mul(RISE_METERS),
    sin(age.mul(5).add(number)).mul(0.14),
  );

  // Flat puffs would be cut by the border of the chimney, so each one comes a little closer.
  const ahead = vec3(TO_CAMERA).mul(radius);

  const place = uv().mul(2).sub(1);
  const reach = place.length();
  const curls = brushNoise(place.mul(1.5).add(vec2(number.mul(7.3), age.mul(-1.6))));
  const body = reach.oneMinus().add(curls.sub(0.5).mul(0.8));
  const isInside = smoothstep(0.7, 1, reach).oneMinus();
  const isThere = smoothstep(0, 0.12, age).mul(age.oneMinus().pow(1.2));

  const puffs = createSwarm({
    geometry: new PlaneGeometry(2, 2).applyQuaternion(FACING_CAMERA),
    material: new MeshLambertNodeMaterial({
      color: "#fbf3e2",
      emissive: "#8d8474",
      transparent: true,
      depthWrite: false,
      opacityNode: smoothstep(0.1, 0.75, body).mul(isInside).mul(isThere).mul(THICKNESS),
      positionNode: positionGeometry
        .mul(radius)
        .add(ahead)
        .add(drift.mul(size))
        .add(vec3(from.x, from.y, from.z)),
    }),
    count: PUFFS,
    middle: from.clone().add(new Vector3(0.7 * size, (RISE_METERS / 2) * size, 0)),
    radius: (RISE_METERS + RADIUS_METERS.old) * size,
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
