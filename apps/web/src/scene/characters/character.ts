import {
  approach,
  floorHeightAt,
  type GroundPoint,
  type HeroKind,
  isStatue,
  isTransformed,
  type OutfitName,
  RUN_METERS_PER_SECOND,
  turnBetween,
} from "@nelcota/game";
import { type AnimationClip, type Group, MathUtils, type Object3D, SkinnedMesh } from "three";

import { createBodyTint } from "./ailments/body-tint";
import { createClothes } from "./clothes";
import { Face } from "./face";
import { Gait } from "./motion/gait";
import { Gaze } from "./motion/gaze";
import { HERO_MOVES } from "./motion/moves";
import { Sway } from "./motion/sway";
import type { Pose } from "./pose";
import { paintSkin } from "./skin";
import { createStormHair } from "./storm-hair";
import type { HeldBlade } from "./weapons/sword";

const SCALE = 1.4; // taller than the doors would ask, because the camera is far
const CLIMB_PER_SECOND = 18; // up a plank without a jump

/** How far the body leans into a turn, in radians. */
const FARTHEST_LEAN = 0.2;
const LEAN_PER_TURN = -0.03; // for each radian per second
const LEAN_CHANGE_PER_SECOND = 8;

/** Who starts to run throws the chest ahead, and who stops leans back. In radians per meter per second. */
const SURGE = 0.024;
const FARTHEST_SURGE = 0.15;
const SURGE_FADE_PER_SECOND = 6;

/** How far a blow bends the body back, in radians, and how fast it goes and comes again. */
const FLINCH_BEND = 0.34;
const BEND_CHANGE_PER_SECOND = 26;
const FLINCH_FADE_PER_SECOND = 7;

/** Who is dazed goes from one side to the other, in radians per second and in radians. */
const REELS = 5.5;
const REEL_LEAN = 0.2;

/** A turn bigger than this in one picture is a new aim, and the body goes there instead of jumping. */
const JUMP_RADIANS = 0.35;
const AIM_PER_SECOND = 30;

/** After a hit the blade stays in the target for a moment, and then runs to where it should be. */
const CATCH_UP_PER_SECOND = 14;

/** Who is stronger than the ground floats over it, in meters. */
const FLOAT_METERS = 0.3;
const FLOAT_CHANGE_PER_SECOND = 5;

/** What a body holds in its hands or on its back. */
export interface Weapons {
  /** The blades that leave a trail when they cut. */
  blades: HeldBlade[];
  /** The open hand that casts, for who casts with it. */
  palm?: Object3D;
  /** The black sun of a scepter. */
  orb?: Object3D;
  /** What moves or disappears in them, after the body. */
  show?: (pose: Pose, seconds: number) => void;
}

/** Someone who moves by themselves. */
export interface Character {
  object: Group;
  blades: HeldBlade[];
  /** The hand that casts, or null when no light leaves it. */
  palm: Object3D | null;
  /** The black sun that she carries, or null for who has none. */
  orb: Object3D | null;
  /** Null for the clothes that the hero always had. */
  wear: (outfit: OutfitName | null) => void;
  /** The eyes follow the danger, if there is any. */
  show: (pose: Pose, seconds: number, danger: GroundPoint | null) => void;
  /** The body stops for a moment, as if the blade met something hard. */
  bite: (seconds: number) => void;
  /** Something hurt: the body goes back a little and comes again. */
  flinch: () => void;
  /** The blood of somebody arrived: the body shines for a moment. */
  feed: () => void;
  /** Celebrates as soon as it has nothing else to do. */
  cheer: () => void;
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

/** The weight of a body arrives later than its feet. */
class Surge {
  private speed = 0;

  /** The angle to draw, ahead. */
  follow({ action, speed }: Pose, seconds: number): number {
    if (action.kind !== "free") {
      this.speed = speed;

      return 0;
    }

    this.speed = MathUtils.damp(this.speed, speed, SURGE_FADE_PER_SECOND, seconds);

    return MathUtils.clamp((speed - this.speed) * SURGE, -FARTHEST_SURGE, FARTHEST_SURGE);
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

/** Where a body is, where it looks and how it leans. */
class Footing {
  private readonly object: Object3D;
  private readonly aim = new Aim();
  private readonly surge = new Surge();
  private flinched = 0;
  private floated = 0;
  private ground = 0;

  constructor(object: Object3D) {
    this.object = object;
    object.rotation.order = "YXZ"; // it leans to its own side, wherever it looks
  }

  flinch(): void {
    this.flinched = FLINCH_BEND;
  }

  stand(pose: Pose, seconds: number): void {
    const { position, rotation } = this.object;
    const climb = floorHeightAt(pose) - this.ground;
    const height = isTransformed({ form: pose.form ?? null }) ? FLOAT_METERS : 0;
    const heading = this.aim.turn(pose.heading, seconds);
    const turn = turnBetween(rotation.y, heading);
    const lean = pose.action.kind === "free" ? leanOf(turn, pose.speed, seconds) : 0;
    const reel = pose.ailment?.kind === "dazed" ? Math.sin(pose.ailmentSeconds * REELS) : 0;
    const bend = this.surge.follow(pose, seconds) - this.flinched;

    this.flinched *= 1 - approach(FLINCH_FADE_PER_SECOND, seconds);
    this.ground += climb * approach(CLIMB_PER_SECOND, seconds);
    this.floated = MathUtils.damp(this.floated, height, FLOAT_CHANGE_PER_SECOND, seconds);
    position.set(pose.x, this.ground + this.floated, pose.z);
    rotation.set(
      MathUtils.damp(rotation.x, bend, BEND_CHANGE_PER_SECOND, seconds),
      heading,
      MathUtils.damp(rotation.z, lean + reel * REEL_LEAN, LEAN_CHANGE_PER_SECOND, seconds),
    );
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

function findSkins(object: Object3D): SkinnedMesh[] {
  const skins: SkinnedMesh[] = [];

  object.traverse((part) => {
    if (isSkin(part)) {
      skins.push(part);
    }
  });

  return skins;
}

export function createCharacter({ hero, object, animations, weapons }: CharacterParts): Character {
  const face = new Face();
  const tint = createBodyTint();
  const skins = findSkins(object);
  const hair = createStormHair(hero, skins);

  const [usual] = skins
    .map((skin) =>
      paintSkin(skin, (picture) => {
        const color = face.paint(picture);

        return tint.recolor(hair?.recolor(color) ?? color);
      }),
    )
    .filter((picture) => picture !== null);

  if (usual === undefined) {
    throw new Error(`The body of the hero "${hero}" has no picture.`);
  }

  object.scale.setScalar(SCALE);

  const gait = new Gait(object, animations, HERO_MOVES[hero]);
  const sway = new Sway(object, hero);
  const gaze = new Gaze(object);
  const footing = new Footing(object);
  const bite = new Bite();

  return {
    object,
    blades: weapons.blades,
    palm: weapons.palm ?? null,
    orb: weapons.orb ?? null,
    wear: createClothes(usual, (picture) => {
      face.repaint(picture);
    }),
    show(pose, seconds, danger) {
      const late = bite.move(seconds);

      footing.stand(pose, seconds);
      tint.follow(pose.ailment?.kind ?? null, seconds);
      hair?.follow(pose, seconds);
      face.update(pose, seconds);

      // A statue stays in the middle of whatever it was doing.
      if (isStatue(pose)) {
        return;
      }

      gait.update({ ...pose, actionSeconds: Math.max(pose.actionSeconds - late, 0) }, seconds);
      gaze.update(pose, danger, seconds);
      weapons.show?.(pose, seconds);
      sway.update(pose, seconds);
    },
    bite(seconds) {
      bite.start(seconds);
    },
    flinch() {
      footing.flinch();
      face.flinch();
    },
    feed() {
      tint.feed();
    },
    cheer() {
      gait.cheer();
    },
  };
}
