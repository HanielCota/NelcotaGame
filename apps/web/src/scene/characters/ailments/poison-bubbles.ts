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

const BUBBLES = 14;
const RISES_PER_SECOND = 0.85;
const HIGHEST_METERS = 2.7;
const CHANGE_SECONDS = 0.25;

export interface PoisonBubbles {
  object: InstancedMesh;
  /** Null when there is no poison. */
  show: (hold: Hold | null) => void;
}

/** Green bubbles that rise around the body and burst over it. */
export function createPoisonBubbles(): PoisonBubbles {
  const amount = uniform(1);
  const chance = hash(instanceIndex.add(17));
  const life = time.mul(RISES_PER_SECOND).add(hash(instanceIndex)).fract();
  const angle = hash(instanceIndex.add(53))
    .mul(Math.PI * 2)
    .add(life.mul(1.6));
  const away = chance.mul(0.35).add(0.42);
  const size = smoothstep(0, 0.2, life)
    .mul(smoothstep(0.88, 1, life).oneMinus())
    .mul(chance.mul(0.075).add(0.055))
    .mul(amount);
  const rim = step(normalView.z, 0.5);
  const shine = step(0.88, normalView.dot(vec3(-0.45, 0.6, 0.66)));
  const object = new InstancedMesh(
    new SphereGeometry(1, 12, 8),
    new MeshBasicNodeMaterial({
      positionNode: positionGeometry
        .mul(size)
        .add(
          vec3(
            sin(angle).mul(away),
            float(HIGHEST_METERS).mul(life).add(0.1),
            cos(angle).mul(away),
          ),
        ),
      colorNode: mix(mix(paint("#a8f03c"), paint("#2f7d1c"), rim), vec3(1), shine),
    }),
    BUBBLES,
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
