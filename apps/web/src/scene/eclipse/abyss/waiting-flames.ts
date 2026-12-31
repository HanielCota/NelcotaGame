import { CONSTELLATION, smoothstep } from "@nelcota/game";
import { Group, Mesh, type Object3D, PlaneGeometry, Vector3 } from "three";
import { uniform } from "three/tsl";

import type { Pose } from "../../characters/pose";
import { DRAW_ORDER } from "../../drawing/draw-order";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { FACING_CAMERA } from "../../view/camera";
import { createCorePaint } from "./abyss-paint";

/** Half a circle over the black sun of the scepter, as the camera sees it. In meters and radians. */
const ARC = { meters: 0.82, between: 0.66 } as const;

/** They turn around it before they stop in their places. */
const ORBIT_RADIANS = 2.2;

const SIZE = 0.5;
const GROW_SECONDS = 0.1;
const LATE_SECONDS = 0.02;

/** Right before it leaves, a fire goes into the sphere, and the real one comes out of there. */
const ENTERS_SECONDS = 0.09;

/** The five fires that turn around the scepter. The sphere drinks each one, and throws the real one. */
export function createWaitingFlames(orb: Object3D): StrikeEffect {
  const age = uniform(0);
  const object = new Group();
  const middle = new Vector3();
  const flames = Array.from({ length: CONSTELLATION.crystals }, (_, index) => {
    const flame = new Mesh(
      new PlaneGeometry(2, 2),
      createCorePaint({ age, seed: uniform(index * 3.7) }),
    );

    flame.quaternion.copy(FACING_CAMERA);
    flame.renderOrder = DRAW_ORDER.front;

    return flame;
  });

  object.add(...flames);

  function place(flame: Mesh, index: number, { actionSeconds }: Pose): void {
    const { startsAt, secondsPerCrystal, crystals } = CONSTELLATION;
    const born = index * LATE_SECONDS;
    const grown = smoothstep(actionSeconds, born, born + GROW_SECONDS);
    const settled = 1 - smoothstep(actionSeconds, 0, startsAt);
    const leavesAt = startsAt + index * secondsPerCrystal;
    const entered = smoothstep(actionSeconds, leavesAt - ENTERS_SECONDS, leavesAt);
    const meters = ARC.meters * (1 - entered);
    const angle = (index - (crystals - 1) / 2) * ARC.between - settled * ORBIT_RADIANS + entered;

    flame.visible = actionSeconds < leavesAt;
    flame.scale.setScalar(Math.max(SIZE * grown * (1 - entered * 0.6), 0.001));
    flame.position
      .set(Math.sin(angle) * meters, Math.cos(angle) * meters, 0.1)
      .applyQuaternion(FACING_CAMERA)
      .add(middle);
  }

  return {
    object,
    show(pose, seconds) {
      object.visible = pose.action.kind === "constellation";
      age.value += seconds;

      if (!object.visible) {
        return;
      }

      orb.getWorldPosition(middle);

      for (const [index, flame] of flames.entries()) {
        place(flame, index, pose);
      }
    },
  };
}
