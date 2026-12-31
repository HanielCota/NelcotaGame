import { floorHeightAt, type GroundPoint, metersBetween } from "@nelcota/game";
import { Group, Vector3 } from "three";

import type { Pose } from "../../characters/pose";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { type Bolt, createBolt } from "../bolt";

/** A massacre cuts eleven times in one second, and the oldest lines are already gone. */
const LINES = 7;
const FADES_SECONDS = 0.34;
const HEIGHT = 1.05;

/** Nobody walks this far between two pictures. */
const JUMP_METERS = 1.1;

/** Where the feet decide the place, except here. */
function isJumping({ action }: Pose): boolean {
  return (
    action.kind === "markJump" ||
    action.kind === "stormReturn" ||
    action.kind === "stormExecution" ||
    action.kind === "judgement"
  );
}

function at({ x, z }: GroundPoint, place: Vector3): Vector3 {
  return place.set(x, floorHeightAt({ x, z }) + HEIGHT, z);
}

/** A line of golden lightning from where he was to where he is, for each jump. */
export function createJumpTrail(): StrikeEffect {
  const lines = Array.from({ length: LINES }, (): { bolt: Bolt; left: number } => ({
    bolt: createBolt({ width: 0.24, spread: 0.5 }),
    left: 0,
  }));
  const from = new Vector3();
  const to = new Vector3();
  let next = 0;
  let before: GroundPoint | null = null;

  return {
    object: new Group().add(...lines.map(({ bolt }) => bolt.object)),
    show(pose, seconds) {
      for (const line of lines) {
        line.left = Math.max(line.left - seconds / FADES_SECONDS, 0);
        line.bolt.show(line.left, seconds);
      }

      const line = lines[next];

      if (
        before !== null &&
        line !== undefined &&
        isJumping(pose) &&
        metersBetween(before, pose) > JUMP_METERS
      ) {
        line.left = 1;
        line.bolt.stretch(at(before, from), at(pose, to));
        line.bolt.show(1, 0);
        next = (next + 1) % LINES;
      }

      before = { x: pose.x, z: pose.z };
    },
  };
}
