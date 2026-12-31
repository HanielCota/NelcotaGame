import type { BossKind } from "@nelcota/game";
import { type Bone, MathUtils, type Object3D } from "three";

import { moveSpring, type Spring } from "../../drawing/motion/spring";
import type { Stance } from "../pose";
import { findBone, requireBone } from "./bone";
import { type Course, type Limbs, SIDES, SMALLEST } from "./limbs";

/** How far each part turns, in radians. */
const STRIDE = 0.62;
const KNEE = 0.95;
const ARM_STRIDE = 0.5;
const ARM_DOWN = -0.1;
const ARM_UP = 1.1;
const OVERHEAD = 2.75;
const SLAMMED = 0.5;
const POINTED = 1.45;
const ELBOW = { rest: 0.28, raised: 0.55, overhead: 0.15, stride: 0.3, side: 0.35 } as const;
const TWIST = { stride: 0.2, throwing: 0.55 } as const;
const BREATH = 0.035;
const BREATHS = 2.3; // in radians per second
const MOUTH = 0.42;

/** Who plays sees them from above, so the face looks up whatever the body does. */
const STEADY = 0.75;
const CHIN_UP = 0.14;

/** The one of the wall has joints of his own. */
type WalkingBoss = Exclude<BossKind, "cajuBravo">;

/** How much of that the neck of each one can do: the stone one has none, and the frog is almost all mouth. */
const NECKS: Record<WalkingBoss, number> = {
  stoneCashew: 0.2,
  mudCashew: 0.5,
  goldCashew: 1,
  queenNut: 1,
  crabCashew: 0.35,
  cactusCashew: 0.6,
  kingCashew: 0.7,
  coconutKing: 0.7,
  fireSerpent: 1,
};

/** An arm that does not throw follows the other one only a little. */
const HELPING = 0.2;

const CHEST_SPRING = { pull: 260, brake: 0.62 };
const HEAD_SPRING = { pull: 190, brake: 0.42 };
const CLOTH_SPRING = { pull: 60, brake: 0.42 };
const LIMB_PER_SECOND = 24;

/** The wind of the movement on what hangs. */
const CLOTH = {
  ahead: 0.1,
  falling: 0.07,
  turning: 0.05,
  most: 0.75,
  weight: 0.6,
  side: 0.5,
} as const;

function still(): Spring {
  return { at: 0, speed: 0 };
}

interface Arm {
  readonly upper: Bone;
  readonly fore: Bone;
  readonly side: number;
}

interface Leg {
  readonly upper: Bone;
  readonly shin: Bone;
  readonly side: number;
}

/**
 * The body of a boss bends at the waist, the neck, the elbows and the knees, and what hangs from it
 * arrives later. The pose says only what it does, and the rest comes from here.
 */
export class BossJoints implements Limbs {
  readonly head: Bone;
  private readonly chest: Bone;
  private readonly arms: Arm[];
  private readonly legs: Leg[];
  private readonly cloth: Bone | null;
  private readonly neck: number;
  private readonly springs = {
    lean: still(),
    twist: still(),
    nod: still(),
    look: still(),
    lifted: still(),
    thrown: still(),
  };

  constructor(model: Object3D, kind: WalkingBoss) {
    this.neck = NECKS[kind];
    this.chest = requireBone(model, "chest");
    this.head = requireBone(model, "head");
    this.cloth = findBone(model, "cape");
    this.arms = SIDES.map(({ word, side }) => ({
      upper: requireBone(model, `arm${word}`),
      fore: requireBone(model, `fore${word}`),
      side,
    }));
    this.legs = SIDES.flatMap(({ word, side }) => {
      const upper = findBone(model, `leg${word}`);
      const shin = findBone(model, `shin${word}`);

      return upper === null || shin === null ? [] : [{ upper, shin, side }];
    });
  }

  move(stance: Stance, course: Course, time: number, seconds: number): void {
    this.bend(stance, time, seconds);

    const size = Math.max(stance.limbs, SMALLEST);

    this.cloth?.scale.setScalar(size);

    for (const arm of this.arms) {
      arm.upper.scale.setScalar(size);
      this.swing(arm, stance, seconds);
    }

    for (const { upper, shin, side } of this.legs) {
      const step = stance.steps * side;

      upper.scale.setScalar(size);
      upper.rotation.x = MathUtils.damp(upper.rotation.x, step * STRIDE, LIMB_PER_SECOND, seconds);
      shin.rotation.x = MathUtils.damp(
        shin.rotation.x,
        Math.max(step, 0) * KNEE,
        LIMB_PER_SECOND,
        seconds,
      );
    }

    this.hang(stance, course, time, seconds);
  }

  /** The waist leads, and the head arrives a moment later, still looking ahead. */
  private bend(stance: Stance, time: number, seconds: number): void {
    const { tilt, steps, fling, lead, voice, bow } = stance;
    const { lean, twist, nod, look } = this.springs;
    const breath = Math.sin(time * BREATHS) * BREATH;
    const turned = -steps * TWIST.stride - fling * lead * TWIST.throwing;

    this.chest.rotation.x = moveSpring(lean, tilt * 0.4 + bow + breath, CHEST_SPRING, seconds);
    this.chest.rotation.y = moveSpring(twist, turned, CHEST_SPRING, seconds);
    this.head.rotation.x = moveSpring(
      nod,
      -((this.chest.rotation.x + tilt) * STEADY + CHIN_UP + voice * MOUTH) * this.neck,
      HEAD_SPRING,
      seconds,
    );
    this.head.rotation.y = moveSpring(
      look,
      (stance.look - this.chest.rotation.y * 0.8) * this.neck,
      HEAD_SPRING,
      seconds,
    );
  }

  private swing({ upper, fore, side }: Arm, stance: Stance, seconds: number): void {
    const { steps, fists, fling, lead } = stance;
    const share = lead === 0 || lead === side ? 1 : HELPING;
    const back = Math.max(-fling, 0) * share;
    const front = Math.max(fling, 0) * share;
    const step = steps * side;
    const goals = {
      x: -back * OVERHEAD - front * (lead === 0 ? SLAMMED : POINTED) - step * ARM_STRIDE,
      z: MathUtils.lerp(ARM_DOWN, ARM_UP, fists) * (1 - (back + front) * 0.7) * side,
      elbow:
        -(
          ELBOW.rest +
          fists * ELBOW.raised +
          back * ELBOW.overhead +
          Math.abs(step) * ELBOW.stride
        ) *
        (1 - front * 0.85),
    };

    upper.rotation.x = MathUtils.damp(upper.rotation.x, goals.x, LIMB_PER_SECOND, seconds);
    upper.rotation.z = MathUtils.damp(upper.rotation.z, goals.z, LIMB_PER_SECOND, seconds);
    fore.rotation.x = MathUtils.damp(fore.rotation.x, goals.elbow, LIMB_PER_SECOND, seconds);
    fore.rotation.z = MathUtils.damp(
      fore.rotation.z,
      fists * ELBOW.side * side,
      LIMB_PER_SECOND,
      seconds,
    );
  }

  /** A cape or the hem of a dress stays behind when the body goes, and swings when it stops. */
  private hang({ steps, tilt }: Stance, course: Course, time: number, seconds: number): void {
    if (this.cloth === null) {
      return;
    }

    const { lifted, thrown } = this.springs;
    const breeze = Math.sin(time * 1.6) * 0.04 + 0.04;
    const wind = Math.abs(course.ahead) * CLOTH.ahead + Math.max(-course.up, 0) * CLOTH.falling;
    const aside = MathUtils.clamp(course.turning * CLOTH.turning, -CLOTH.side, CLOTH.side);

    this.cloth.rotation.x = moveSpring(
      lifted,
      Math.min(wind, CLOTH.most) + breeze - (this.chest.rotation.x + tilt) * CLOTH.weight,
      CLOTH_SPRING,
      seconds,
    );
    this.cloth.rotation.z = moveSpring(thrown, aside + steps * 0.08, CLOTH_SPRING, seconds);
  }
}
