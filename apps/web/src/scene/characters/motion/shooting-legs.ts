import { isTransformed, turnBetween } from "@nelcota/game";
import {
  type AnimationClip,
  type Interpolant,
  type KeyframeTrack,
  LinearInterpolant,
  MathUtils,
  type Object3D,
  Quaternion,
  QuaternionLinearInterpolant,
  Vector3,
} from "three";

import type { Pose } from "../pose";

/** What people do with the arms while they walk. */
const WALKING_SHOTS: ReadonlySet<Pose["action"]["kind"]> = new Set([
  "shot",
  "astralDart",
  "spark",
  "arcaneShot",
  "levitation",
  "leafVolley",
  "leafControl",
]);

/** Nobody walks in the air. */
function isWalkingShot({ action, form }: Pose): boolean {
  return WALKING_SHOTS.has(action.kind) && !isTransformed({ form: form ?? null });
}

const LEGS = ["UpLeg", "Leg", "Foot", "ToeBase"].flatMap((part) => [`Left${part}`, `Right${part}`]);

/** The steps of a run, but shorter: from 0, the feet of the shot, to 1, the ones of the run. */
const STRIDE = 0.68;

/** The bow turns the hips to this side, in radians, so the legs prefer to look near it. */
const EASY_SIDE = -Math.PI / 4;

const STILL_SPEED = 0.3;
const CHANGE_PER_SECOND = 14;
const TURN_PER_SECOND = 12;
const UP = new Vector3(0, 1, 0);

interface Step {
  side: number;
  /** 1 walks ahead and -1 walks backwards. */
  way: number;
}

/** The hips look to where the feet go, or to the opposite side when that twists the body less. */
export function stepTo(side: number): Step {
  const back = turnBetween(Math.PI, side);
  const isAhead = Math.abs(turnBetween(EASY_SIDE, side)) <= Math.abs(turnBetween(EASY_SIDE, back));

  return isAhead ? { side: turnBetween(0, side), way: 1 } : { side: back, way: -1 };
}

function requireBone(body: Object3D, name: string): Object3D {
  const bone = body.getObjectByName(name);

  if (bone === undefined) {
    throw new Error(`The model of the character has no "${name}" bone.`);
  }

  return bone;
}

/** Puts walking legs under somebody who shoots. The chest and the arms stay in the shot. */
export class ShootingLegs {
  private readonly hips: Object3D;
  private readonly spine: Object3D;
  private readonly legs: { bone: Object3D; turn: Interpolant }[];
  private readonly hipsTurn: Interpolant;
  private readonly hipsPlace: Interpolant;
  private readonly last = new Vector3();
  private share = 0;
  private side = 0;
  private way = 1;
  private readonly shot = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly walk = new Quaternion();

  constructor(body: Object3D, run: AnimationClip) {
    function findTrack(name: string): KeyframeTrack {
      const found = run.tracks.find((one) => one.name === name);

      if (found === undefined) {
        throw new Error(`The run of the character does not move "${name}".`);
      }

      return found;
    }

    function readTurns(bone: string): Interpolant {
      const { times, values } = findTrack(`${bone}.quaternion`);

      return new QuaternionLinearInterpolant(times, values, 4);
    }

    const { times, values } = findTrack("Hips.position");

    this.hips = requireBone(body, "Hips");
    this.spine = requireBone(body, "Spine02");
    this.legs = LEGS.map((name) => ({
      bone: requireBone(body, name),
      turn: readTurns(name),
    }));
    this.hipsTurn = readTurns("Hips");
    this.hipsPlace = new LinearInterpolant(times, values, 3);
  }

  /** Reads to where the feet go. Returns how fast the steps of the run pass, less than 0 backwards. */
  follow(pose: Pose, isChange: boolean, seconds: number): number {
    const { x, z, heading, speed } = pose;
    const isWalking = isWalkingShot(pose) && speed > STILL_SPEED;
    const [east, south] = [x - this.last.x, z - this.last.z];

    this.last.set(x, 0, z);

    if (isWalking && Math.hypot(east, south) > 0) {
      const step = stepTo(turnBetween(heading, Math.atan2(east, south)));
      const turned = turnBetween(this.side, step.side);

      this.way = step.way;
      this.side += this.share === 0 ? turned : MathUtils.damp(0, turned, TURN_PER_SECOND, seconds);
    }

    this.share = isChange
      ? Number(isWalking)
      : MathUtils.damp(this.share, Number(isWalking), CHANGE_PER_SECOND, seconds);

    return isWalking ? this.way / STRIDE : 1;
  }

  /** After the animation of the shot, with the moment of the run. */
  walkAt(seconds: number): void {
    if (this.share < 0.001) {
      return;
    }

    for (const { bone, turn } of this.legs) {
      bone.quaternion.slerp(this.walk.fromArray(turn.evaluate(seconds)), this.share * STRIDE);
    }

    this.shot.copy(this.hips.quaternion);
    this.turn
      .setFromAxisAngle(UP, this.side)
      .multiply(this.walk.fromArray(this.hipsTurn.evaluate(seconds)));
    this.hips.quaternion.slerp(this.turn, this.share);
    this.hips.position.y = MathUtils.lerp(
      this.hips.position.y,
      Number(this.hipsPlace.evaluate(seconds)[1]),
      this.share,
    );

    // The hips turned, and the chest goes back to where the bow points.
    this.spine.quaternion
      .premultiply(this.shot)
      .premultiply(this.turn.copy(this.hips.quaternion).invert());
  }
}
