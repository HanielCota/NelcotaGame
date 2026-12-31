import {
  floorHeightAt,
  isAscended,
  smoothstep as stepOf,
  STEP_SECONDS,
  THUNDER_TOP,
} from "@nelcota/game";
import { MathUtils, type Object3D, Vector3 } from "three";

import type { Pose } from "../../characters/pose";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { createThunderTop } from "./thunder-top";

/** From its middle to its border, with each charge, in meters. */
const SIZES = [0.24, 0.33, 0.42] as const;
const ASCENDED_SHARE = 1.7;
const ABOVE_METERS = 0.16;
const CHANGE_PER_SECOND = 14;

/** Ahead of the chest, when he runs with it. */
const AHEAD_METERS = 1;
const RUN_HEIGHT = 1.05;
const RUN_SHARE = 1.7;

function chargeOf(held: number): 0 | 1 | 2 {
  if (held >= THUNDER_TOP.stages[2].after) {
    return 2;
  }

  return held >= THUNDER_TOP.stages[1].after ? 1 : 0;
}

/** The size and the energy that it has now. Nothing when his hand is empty. */
export function topOf({ action, actionSeconds, storm }: Pose): { size: number; energy: number } {
  const ascended = isAscended({ storm: storm ?? null }) ? ASCENDED_SHARE : 1;

  if (action.kind === "thunderTop") {
    const gone = stepOf(actionSeconds, THUNDER_TOP.restsAt - 0.06, THUNDER_TOP.restsAt + 0.08);

    return { size: SIZES[action.stage] * RUN_SHARE * ascended * (1 - gone), energy: 1 };
  }

  const steps = storm?.topSteps ?? null;

  if (steps === null || action.kind === "fallen") {
    return { size: 0, energy: 0 };
  }

  const stage = chargeOf(steps * STEP_SECONDS);

  return { size: SIZES[stage] * ascended, energy: stage / 2 };
}

/** The top of thunder over his left hand while it grows, and before him when he strikes with it. */
export function createHandTop(palm: Object3D): StrikeEffect {
  const top = createThunderTop();
  const place = new Vector3();
  let size = 0;

  return {
    object: top.object,
    show(pose, seconds) {
      const goal = topOf(pose);

      size = MathUtils.damp(size, goal.size, CHANGE_PER_SECOND, seconds);
      palm.getWorldPosition(place);

      if (pose.action.kind === "thunderTop") {
        place.set(
          pose.x + Math.sin(pose.heading) * AHEAD_METERS,
          floorHeightAt(pose) + RUN_HEIGHT,
          pose.z + Math.cos(pose.heading) * AHEAD_METERS,
        );
      }

      top.object.position.lerp(place, pose.action.kind === "thunderTop" ? 0.6 : 1);

      if (pose.action.kind !== "thunderTop") {
        top.object.position.y += ABOVE_METERS + size;
      }

      top.show(size, goal.energy, seconds);
    },
  };
}
