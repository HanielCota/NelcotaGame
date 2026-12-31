import { floorHeightAt } from "@nelcota/game";
import { type InstancedMesh, MathUtils, Object3D } from "three";

import type { Pose } from "../../characters/pose";
import { createShiningPaint, type DaggerModel } from "../../characters/weapons/dagger";
import { createInstances, placeMatrix } from "../../drawing/instances";
import { auraShareOf } from "./thunder-aura";

const DAGGERS = 6;
const AWAY_METERS = 1.15;
const HEIGHT = 1.25;
const SIZE = 1.8;
const PACE = 1.7;

/** Around who no blow can touch, they go much faster. */
const GUARD_PACE = 9;
const CHANGE_PER_SECOND = 7;

/** The daggers that float around him in the supreme form. */
export function createFloatingDaggers({ geometry, map }: DaggerModel): {
  object: InstancedMesh;
  show: (pose: Pose, seconds: number) => void;
} {
  const places = Array.from({ length: DAGGERS }, () => placeMatrix({ x: 0, z: 0 }));
  const object = createInstances({ geometry, material: createShiningPaint(map) }, places);
  const each = new Object3D();
  let turn = 0;
  let age = 0;
  let share = 0;

  object.frustumCulled = false;
  object.castShadow = false;

  return {
    object,
    show(pose, seconds) {
      const isGuarded = (pose.storm?.guardSteps ?? 0) > 0;
      const ground = floorHeightAt(pose);

      age += seconds;
      turn += seconds * (isGuarded ? GUARD_PACE : PACE);
      share = MathUtils.damp(share, auraShareOf(pose), CHANGE_PER_SECOND, seconds);

      for (let dagger = 0; dagger < DAGGERS; dagger += 1) {
        const angle = turn + (dagger / DAGGERS) * Math.PI * 2;
        const away = AWAY_METERS * (0.4 + share * 0.6);

        each.position.set(
          pose.x + Math.sin(angle) * away,
          ground + HEIGHT + Math.sin(age * 2.2 + dagger * 1.9) * 0.16,
          pose.z + Math.cos(angle) * away,
        );
        each.rotation.set(Math.PI, angle, 0.25);
        each.scale.setScalar(Math.max(share * SIZE, 0.0001));
        each.updateMatrix();
        object.setMatrixAt(dagger, each.matrix);
      }

      object.instanceMatrix.needsUpdate = true;
    },
  };
}
