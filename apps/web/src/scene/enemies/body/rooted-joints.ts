import { type Bone, MathUtils, type Object3D } from "three";

import { moveSpring, type Spring } from "../../drawing/motion/spring";
import type { Stance } from "../pose";
import { requireBone } from "./bone";
import { type Course, type Limbs, SIDES, SMALLEST } from "./limbs";

/** How far each part turns, in radians. */
const RAISED = 1.05;
const GUARDED = 0.34;
const PRESSED = 0.06;
const ELBOW = { raised: 0.6, guarded: 0.3 } as const;
/** To the middle of the floor. The arms rest around it. */
const INWARD = { raised: 0.3, down: 0.85 } as const;

const CREEP = 0.035;
const BREATH = 0.03;
const MOUTH = 0.12;
const CHIN_UP = 0.22; // who plays sees him from above
const HELPING = 0.18;

const HEAVY = { pull: 120, brake: 0.55 };
const ARM_PER_SECOND = 15;

interface Arm {
  readonly upper: Bone;
  readonly fore: Bone;
  readonly side: number;
}

function still(): Spring {
  return { at: 0, speed: 0 };
}

/**
 * A body that is stuck to the wall. It never walks, and its arms are roots: they rest around the
 * floor, go up slowly and come down over the middle of it.
 */
export class RootedJoints implements Limbs {
  readonly head: Bone;
  private readonly chest: Bone;
  private readonly arms: Arm[];
  private readonly springs = { lean: still(), nod: still(), look: still() };

  constructor(model: Object3D) {
    this.chest = requireBone(model, "chest");
    this.head = requireBone(model, "head");
    this.arms = SIDES.map(({ word, side }) => ({
      upper: requireBone(model, `arm${word}`),
      fore: requireBone(model, `fore${word}`),
      side,
    }));
  }

  move(stance: Stance, _: Course, time: number, seconds: number): void {
    const { lean, nod, look } = this.springs;
    const breath = Math.sin(time * 1.5) * BREATH;

    this.chest.rotation.x = moveSpring(lean, stance.bow * 0.5 + breath, HEAVY, seconds);
    this.head.rotation.x = moveSpring(
      nod,
      stance.bow * 0.4 - CHIN_UP - stance.voice * MOUTH,
      HEAVY,
      seconds,
    );
    this.head.rotation.y = moveSpring(look, stance.look, HEAVY, seconds);

    for (const arm of this.arms) {
      this.swing(arm, stance, time, seconds);
    }
  }

  private swing({ upper, fore, side }: Arm, stance: Stance, time: number, seconds: number): void {
    const { fling, fists, lead } = stance;
    const share = lead === 0 || lead === side ? 1 : HELPING;
    const up = Math.max(-fling, 0) * share;
    const down = Math.max(fling, 0) * share;
    const guard = fists * (1 - Math.max(up, down));
    const creep = Math.sin(time * 0.9 + side) * CREEP;
    const turn = (name: "x" | "y", bone: Bone, goal: number): void => {
      bone.rotation[name] = MathUtils.damp(bone.rotation[name], goal, ARM_PER_SECOND, seconds);
    };

    upper.rotation.order = "YXZ";
    upper.scale.setScalar(Math.max(stance.limbs, SMALLEST));
    turn("x", upper, -up * RAISED - guard * GUARDED + down * PRESSED + creep);
    turn("y", upper, -side * (up * INWARD.raised + down * INWARD.down) + creep);
    turn("x", fore, -up * ELBOW.raised - guard * ELBOW.guarded + creep);
  }
}
