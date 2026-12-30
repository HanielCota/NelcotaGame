import type { Bone, Object3D } from "three";
import { MathUtils } from "three";

import type { Stance } from "../pose";
import { requireBone } from "./bone";

/** What moves the soft parts of a body, besides the pose. */
export interface Course {
  /** Meters per second to where the body looks, less than 0 backwards, and up. */
  readonly ahead: number;
  readonly up: number;
  /** Radians per second. */
  readonly turning: number;
}

/** The parts of a body that bend. */
export interface Limbs {
  /** What the horns and the crystals follow. */
  readonly head: Object3D;
  move: (stance: Stance, course: Course, time: number, seconds: number) => void;
}

/** Bones with no size at all have no direction, and the light on them would be a black spot. */
export const SMALLEST = 0.001;

/** The left one is on the side of positive x. */
export const SIDES = [
  { word: "Left", side: 1 },
  { word: "Right", side: -1 },
] as const;

/** How far each part turns, in radians. */
const STRIDE = 0.75;
const ARM_STRIDE = 0.55;
const FLING = 1.5;
const ARM_DOWN = -0.25;
const ARM_UP = 1.25;
const FISTS_PER_SECOND = 26;
const LEGS_PER_SECOND = 34;

/** A fruit is one piece, with the arms and the legs of a doll. */
export class FruitLimbs implements Limbs {
  readonly head: Bone;
  private readonly arms: { bone: Bone; side: number }[];
  private readonly legs: { bone: Bone; side: number }[];
  private fists = 0;

  constructor(model: Object3D) {
    this.head = requireBone(model, "body");
    this.arms = SIDES.map(({ word, side }) => ({ bone: requireBone(model, `arm${word}`), side }));
    this.legs = SIDES.map(({ word, side }) => ({ bone: requireBone(model, `leg${word}`), side }));
  }

  move({ limbs, steps, fling, fists }: Stance, _: Course, __: number, seconds: number): void {
    const size = Math.max(limbs, SMALLEST);

    this.fists = MathUtils.damp(this.fists, fists, FISTS_PER_SECOND, seconds);

    const raised = MathUtils.lerp(ARM_DOWN, ARM_UP, this.fists);

    for (const { bone, side } of this.legs) {
      bone.scale.setScalar(size);
      bone.rotation.x = MathUtils.damp(
        bone.rotation.x,
        steps * side * STRIDE,
        LEGS_PER_SECOND,
        seconds,
      );
    }

    for (const { bone, side } of this.arms) {
      bone.scale.setScalar(size);
      bone.rotation.set(-steps * side * ARM_STRIDE - fling * FLING, 0, raised * side);
    }
  }
}
