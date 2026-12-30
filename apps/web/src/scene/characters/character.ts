import {
  approach,
  floorHeightAt,
  type HeroKind,
  type OutfitName,
  RUN_METERS_PER_SECOND,
  turnBetween,
} from "@nelcota/game";
import { type AnimationClip, type Group, MathUtils, type Object3D, SkinnedMesh } from "three";

import { createClothes } from "./clothes";
import { Face } from "./face";
import { Gait } from "./motion/gait";
import { HERO_MOVES } from "./motion/moves";
import { Sway } from "./motion/sway";
import type { Pose } from "./pose";
import { paintSkin } from "./skin";
import type { HeldSword } from "./weapons/sword";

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

/** What a body holds. */
export interface Weapons {
  /** The blades that leave a trail when they cut. */
  swords: HeldSword[];
  /** What moves in them, after the body. */
  show?: () => void;
}

/** Someone who moves by themselves. */
export interface Character {
  object: Group;
  swords: HeldSword[];
  /** Null for the clothes that the hero always had. */
  wear: (outfit: OutfitName | null) => void;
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

interface CharacterParts {
  hero: HeroKind;
  /** The body, already with the weapons in its hands. */
  object: Group;
  animations: readonly AnimationClip[];
  weapons: Weapons;
}

export function createCharacter({ hero, object, animations, weapons }: CharacterParts): Character {
  const skins: SkinnedMesh[] = [];

  object.traverse((part) => {
    if (isSkin(part)) {
      skins.push(part);
    }
  });

  const face = new Face();

  const [usual] = skins.map((skin) => paintSkin(skin, face)).filter((picture) => picture !== null);

  if (usual === undefined) {
    throw new Error(`The body of the hero "${hero}" has no picture.`);
  }

  object.scale.setScalar(SCALE);
  object.rotation.order = "YXZ"; // it leans to its own side, wherever it looks

  const gait = new Gait(object, animations, HERO_MOVES[hero]);
  const sway = new Sway(object, hero);
  const aim = new Aim();
  const bite = new Bite();
  let flinched = 0;

  return {
    object,
    swords: weapons.swords,
    wear: createClothes(usual, (picture) => {
      face.repaint(picture);
    }),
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
      weapons.show?.();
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
