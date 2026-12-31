import {
  floorHeightAt,
  IMPERIAL_STORM,
  isTransformed,
  LEAF_CONTROL,
  type LeafStage,
  stageOf,
} from "@nelcota/game";
import { Group, Vector3 } from "three";

import type { Pose } from "../../characters/pose";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { createLeafSwirl, type Swirl } from "./leaf-swirl";

const AURA_LEAVES = 110;
const SWARM_LEAVES = 340;
const SWARM_HEIGHT = 1.7;

type AuraLook = Omit<Swirl, "middle">;

const NO_LEAVES: AuraLook = { radius: 0.8, height: 1.6, pace: 1.5, share: 0, roundness: 0 };

/** The leaves that stay around him in each stage. */
const AURAS: Readonly<Record<LeafStage, AuraLook>> = {
  katana: NO_LEAVES,
  leaves: { radius: 1.25, height: 2.3, pace: 1.7, share: 0.5, roundness: 0 },
  garden: { radius: 1.7, height: 3, pace: 2.4, share: 1, roundness: 0 },
  arena: { radius: 1.4, height: 2.6, pace: 1.6, share: 0.35, roundness: 0 },
  emperor: { ...NO_LEAVES, pace: 3 },
};

/** The wall of the second stage: every leaf close around him. */
const WALL: AuraLook = { radius: 1.75, height: 2.4, pace: 4.2, share: 1, roundness: 1 };
const WALL_MIDDLE = 1.3;

/** The golden storm of the great release is as wide as the floor that opens. */
const STORM: AuraLook = { radius: 5, height: 4, pace: 3.4, share: 1, roundness: 0 };
const STORM_STARTS = 1.35;

function hasWall({ barrier }: Pose): boolean {
  return barrier !== undefined && barrier !== null && barrier.owner === null;
}

function auraOf(pose: Pose, stage: LeafStage | null): AuraLook {
  if (stage === null || pose.action.kind === "fallen") {
    return NO_LEAVES;
  }

  if (hasWall(pose)) {
    return WALL;
  }

  if (pose.action.kind === "supremeRelease" && pose.actionSeconds > STORM_STARTS) {
    return STORM;
  }

  return AURAS[stage];
}

/** The leaves that he became the master of: some around him, and many where he points. */
export function createLeafCompany(): StrikeEffect {
  const aura = createLeafSwirl(AURA_LEAVES);
  const swarm = createLeafSwirl(SWARM_LEAVES);
  const object = new Group().add(aura.object, swarm.object);
  const middle = new Vector3();
  const place = new Vector3();

  return {
    object,
    show(pose, seconds) {
      const { x, z, action } = pose;
      const form = { form: pose.form ?? null };
      const look = auraOf(pose, stageOf(form));
      const ground = floorHeightAt(pose);

      middle.set(x, ground + look.roundness * WALL_MIDDLE, z);
      aura.follow({ ...look, middle }, seconds);

      if (action.kind !== "leafControl") {
        // They come back to him, and go away on the way.
        place.lerp(middle, 1 - Math.exp(-7 * seconds));
        swarm.follow({ ...NO_LEAVES, middle: place, pace: 4 }, seconds);

        return;
      }

      const { target, isStorm } = action;

      place.set(target.x, floorHeightAt(target) + 0.15, target.z);
      swarm.follow(
        {
          middle: place,
          radius: isStorm ? IMPERIAL_STORM.reach : LEAF_CONTROL.reach,
          height: isStorm ? SWARM_HEIGHT * 1.6 : SWARM_HEIGHT,
          pace: isTransformed(form) ? 9 : 7,
          share: isStorm ? 1 : 0.6,
          roundness: 0,
        },
        seconds,
      );
    },
  };
}
