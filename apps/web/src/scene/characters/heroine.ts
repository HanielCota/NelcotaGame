import { approach, floorHeightAt, RUN_METERS_PER_SECOND, turnBetween } from "@nelcota/game";
import { type AnimationClip, Group, MathUtils, type Object3D, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

import heroineUrl from "../../../assets/models/characters/heroine.glb";
import { Face } from "./face";
import { Gait } from "./gait";
import type { Pose } from "./pose";
import { paintSkin } from "./skin";
import { Sway } from "./sway";
import { type Hand, type HeldSword, loadSword } from "./sword";

/** Marks inside the model, in the palms, where the swords go. */
const GRIPS: Record<Hand, string> = { left: "leftGrip", right: "rightGrip" };

const SCALE = 1.4; // taller than the doors would ask, because the camera is far
const CLIMB_PER_SECOND = 18; // up a plank without a jump

/** How far the body leans into a turn, in radians. */
const FARTHEST_LEAN = 0.2;
const LEAN_PER_TURN = -0.03; // for each radian per second
const LEAN_CHANGE_PER_SECOND = 8;

/** How far a blow bends the body back, in radians, and how fast it goes and comes again. */
const FLINCH_BEND = 0.34;
const BEND_CHANGE_PER_SECOND = 26;
const FLINCH_FADE_PER_SECOND = 7;

/** A turn bigger than this in one picture is a new aim, and the body goes there instead of jumping. */
const JUMP_RADIANS = 0.35;
const AIM_PER_SECOND = 30;

/** After a hit the blade stays in the target for a moment, and then runs to where it should be. */
const CATCH_UP_PER_SECOND = 14;

/** Someone who moves by themselves. */
export interface Character {
  object: Group;
  swords: HeldSword[];
  show: (pose: Pose, seconds: number) => void;
  /** The body stops for a moment, as if the blade met something hard. */
  bite: (seconds: number) => void;
  /** Something hurt: the body goes back a little and comes again. */
  flinch: () => void;
}

function leanOf(turn: number, speed: number, seconds: number): number {
  const effort = MathUtils.clamp(speed / RUN_METERS_PER_SECOND, 0, 1);
  const lean = (turn / Math.max(seconds, 0.001)) * LEAN_PER_TURN;

  return MathUtils.clamp(lean, -FARTHEST_LEAN, FARTHEST_LEAN) * effort;
}

/** Turns a body without a jump, and never behind a small turn. */
class Aim {
  private heading = 0;
  private left = 0;

  /** The heading to draw. */
  turn(heading: number, seconds: number): number {
    const turned = turnBetween(this.heading, heading);

    if (Math.abs(turned) > JUMP_RADIANS) {
      this.left = turnBetween(0, this.left - turned);
    }

    this.heading = heading;
    this.left *= 1 - approach(AIM_PER_SECOND, seconds);

    return heading + this.left;
  }
}

/** How far the drawing is behind the match, because a blade is stuck in something. */
class Bite {
  private stuck = 0;
  private late = 0;

  start(seconds: number): void {
    this.stuck = Math.max(this.stuck, seconds);
  }

  move(seconds: number): number {
    const still = Math.min(this.stuck, seconds);

    this.stuck -= still;
    this.late = (this.late + still) * (1 - approach(CATCH_UP_PER_SECOND, seconds - still));

    return this.late;
  }
}

function isSkin(part: Object3D): part is SkinnedMesh {
  return part instanceof SkinnedMesh;
}

function putSword(body: Group, { object, hand }: HeldSword): void {
  const grip = body.getObjectByName(GRIPS[hand]);

  if (grip === undefined) {
    throw new Error(`The model ${heroineUrl} has no "${GRIPS[hand]}" mark.`);
  }

  grip.add(object);
}

/** Makes swordswomen with pink hair and two curved swords. They share everything but the bones. */
export async function loadHeroine(): Promise<() => Character> {
  const [{ scene, animations }, createSword] = await Promise.all([
    new GLTFLoader().loadAsync(heroineUrl),
    loadSword(),
  ]);

  return () => {
    const object = new Group().add(clone(scene));

    return createCharacter(object, animations, [createSword("left"), createSword("right")]);
  };
}

function createCharacter(
  object: Group,
  animations: readonly AnimationClip[],
  swords: HeldSword[],
): Character {
  const skins: SkinnedMesh[] = [];

  object.traverse((part) => {
    if (isSkin(part)) {
      skins.push(part);
    }
  });

  const face = new Face();

  for (const skin of skins) {
    paintSkin(skin, face);
  }

  for (const sword of swords) {
    putSword(object, sword);
  }

  object.scale.setScalar(SCALE);
  object.rotation.order = "YXZ"; // it leans to its own side, wherever it looks

  const gait = new Gait(object, animations);
  const sway = new Sway(object);
  const aim = new Aim();
  const bite = new Bite();
  let flinched = 0;

  return {
    object,
    swords,
    show(pose, seconds) {
      const climb = floorHeightAt(pose) - object.position.y;
      const late = bite.move(seconds);
      const heading = aim.turn(pose.heading, seconds);
      const turn = turnBetween(object.rotation.y, heading);
      const lean = pose.action.kind === "free" ? leanOf(turn, pose.speed, seconds) : 0;

      flinched *= 1 - approach(FLINCH_FADE_PER_SECOND, seconds);
      object.position.set(
        pose.x,
        object.position.y + climb * approach(CLIMB_PER_SECOND, seconds),
        pose.z,
      );
      object.rotation.set(
        MathUtils.damp(object.rotation.x, -flinched, BEND_CHANGE_PER_SECOND, seconds),
        heading,
        MathUtils.damp(object.rotation.z, lean, LEAN_CHANGE_PER_SECOND, seconds),
      );
      gait.update({ ...pose, actionSeconds: Math.max(pose.actionSeconds - late, 0) }, seconds);
      sway.update(pose, seconds);
      face.update(pose, seconds);
    },
    bite(seconds) {
      bite.start(seconds);
    },
    flinch() {
      flinched = FLINCH_BEND;
      face.flinch();
    },
  };
}
