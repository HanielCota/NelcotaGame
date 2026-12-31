import { InstancedMesh, MathUtils, SphereGeometry } from "three";
import {
  cos,
  float,
  hash,
  instanceIndex,
  mix,
  normalView,
  positionGeometry,
  sin,
  smoothstep,
  step,
  time,
  uniform,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial } from "three/webgpu";

import { paint } from "../../drawing/paint/paint";
import type { Hold } from "../../ice/ice-block";

const DROPS = 12;
const FALLS_PER_SECOND = 1.5;
const WOUND_METERS = 1.55;
const CHANGE_SECONDS = 0.2;

export interface BloodDrops {
  object: InstancedMesh;
  /** Null when there is no cut. */
  show: (hold: Hold | null) => void;
}

/** Drops that leave the body and fall faster and faster. */
export function createBloodDrops(): BloodDrops {
  const amount = uniform(1);
  const chance = hash(instanceIndex.add(29));
  const life = time.mul(FALLS_PER_SECOND).add(hash(instanceIndex)).fract();
  const angle = hash(instanceIndex.add(71)).mul(Math.PI * 2);
  const away = chance.mul(0.2).add(0.34).add(life.mul(0.22));
  const height = float(WOUND_METERS).mul(chance.mul(0.35).add(0.65)).mul(life.mul(life).oneMinus());
  const size = smoothstep(0, 0.15, life).mul(chance.mul(0.035).add(0.055)).mul(amount);
  const rim = step(normalView.z, 0.5);
  const shine = step(0.86, normalView.dot(vec3(-0.45, 0.6, 0.66)));
  const object = new InstancedMesh(
    new SphereGeometry(1, 10, 8),
    new MeshBasicNodeMaterial({
      positionNode: positionGeometry
        .mul(vec3(size, size.mul(life.mul(1.2).add(1)), size))
        .add(vec3(sin(angle).mul(away), height, cos(angle).mul(away))),
      colorNode: mix(mix(paint("#e5203a"), paint("#7d0c22"), rim), vec3(1, 0.75, 0.72), shine),
    }),
    DROPS,
  );

  object.frustumCulled = false; // the paint decides where each one is

  return {
    object,
    show(hold) {
      object.visible = hold !== null;

      if (hold !== null) {
        amount.value = Math.min(
          MathUtils.smoothstep(hold.seconds, 0, CHANGE_SECONDS),
          MathUtils.smoothstep(hold.left, 0, CHANGE_SECONDS),
        );
      }
    },
  };
}
