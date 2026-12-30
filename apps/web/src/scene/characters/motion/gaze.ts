import { type GroundPoint, headingTo, turnBetween } from "@nelcota/game";
import { MathUtils, type Object3D, Quaternion, Vector3 } from "three";

import type { Pose } from "../pose";

/** The neck starts the turn and the head ends it. */
const PARTS = [
  { name: "neck", share: 0.4 },
  { name: "Head", share: 0.6 },
] as const;

/** The farthest that a head goes, in radians. */
const FARTHEST = 1.05;

/** What is behind the back is not seen, and the head comes back to the front. */
const BEHIND = 2.3;

const TURN_PER_SECOND = 7;
const SMALLEST = 0.001;
const UP = new Vector3(0, 1, 0);

/** How far the head turns to see a place, in radians. */
export function gazeTo({ action, heading, ...body }: Pose, place: GroundPoint | null): number {
  if (place === null || action.kind !== "free") {
    return 0;
  }

  const side = turnBetween(heading, headingTo(body, place));

  return Math.abs(side) > BEHIND ? 0 : MathUtils.clamp(side, -FARTHEST, FARTHEST);
}

const around = new Quaternion();
const undo = new Quaternion();
const turn = new Quaternion();

/** The eyes of who runs or waits stay on the closest danger. */
export class Gaze {
  private readonly body: Object3D;
  private readonly parts: { bone: Object3D; share: number }[];
  private side = 0;

  constructor(body: Object3D) {
    this.body = body;
    this.parts = PARTS.flatMap(({ name, share }) => {
      const bone = body.getObjectByName(name);

      return bone === undefined ? [] : [{ bone, share }];
    });
  }

  /** After the animation, which writes the same bones again in the next picture. */
  update(pose: Pose, place: GroundPoint | null, seconds: number): void {
    this.side = MathUtils.damp(this.side, gazeTo(pose, place), TURN_PER_SECOND, seconds);

    if (Math.abs(this.side) < SMALLEST) {
      return;
    }

    for (const { bone, share } of this.parts) {
      this.readFrame(bone);
      undo.copy(around).invert();
      turn.setFromAxisAngle(UP, this.side * share);
      bone.quaternion.premultiply(undo.multiply(turn).multiply(around));
    }
  }

  /** How the parent of a bone is turned, seen from the feet of the body. */
  private readFrame(bone: Object3D): void {
    around.identity();

    for (let part = bone.parent; part !== null && part !== this.body; part = part.parent) {
      around.premultiply(part.quaternion);
    }
  }
}
