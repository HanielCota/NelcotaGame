import {
  ENEMIES,
  type EnemyKind,
  floorHeightAt,
  type Phase,
  turnBetween,
  warningSeconds,
} from "@nelcota/game";
import { type Bone, Color, Group, MathUtils, type Object3D, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { attribute, texture } from "three/tsl";
import { MeshToonNodeMaterial } from "three/webgpu";

import { paintSkin } from "../characters/skin";
import { Handover } from "../drawing/motion/handover";
import { moveSpring, type Spring } from "../drawing/motion/spring";
import { createHalo } from "../drawing/paint/halo";
import { createIceBlockMaker, type Hold, type IceBlock } from "../ice/ice-block";
import { requireBone } from "./body/bone";
import { BossJoints } from "./body/boss-joints";
import { type Course, FruitLimbs, type Limbs, SMALLEST } from "./body/limbs";
import { RootedJoints } from "./body/rooted-joints";
import {
  createEnemyTint,
  enemyLookOf,
  type EnemyTint,
  isBoss,
  modelOf,
  MODELS,
  sizeOf,
} from "./enemy-looks";
import { type Stance, STANDING } from "./pose";
import { type ShownEnemy, stanceOf } from "./stance";
import { createGear, type Gear } from "./wear/gear";
import { createHeadwearMaker, type Headwear } from "./wear/headwear";

/** The somersaults turn around this height, in meters. */
const MIDDLE = 0.62;

/** How fast a pose changes into the next one, so nothing jumps. */
const POSE_PER_SECOND = 26;

/** These two also shake on purpose, so they follow more closely. */
const SWAY_PER_SECOND = 60;
const LIFT_PER_SECOND = 45;

/** Faster than this it only walks, in meters per second. */
const WALKING = 1.1;
const WALK_CHANGE_PER_SECOND = 11;

const FLASH_COLOR = new Color("#ffe9c4");
const FLASH_STRENGTH = 0.85;
const FLASH_FADE_PER_SECOND = 9;

/** An angry mini boss glows like embers. The flash of a blow is stronger than that. */
const ANGER_COLOR = new Color("#ff3b14");
const ANGER_STRENGTH = 0.34;
const ANGER_PULSE = 0.16;
const ANGER_PULSES_PER_SECOND = 7; // in radians

/** A lit bomb blinks faster and faster. */
const FUSE_GLOW = 0.9;
const FUSE_BLINKS = 34; // in radians, until the blast

/** How much of the color of the ice each one takes: only cold, or inside it. */
const CHILLED = 0.8;
const FROZEN = 0.8;
const COLD_PER_SECOND = 9;

/** What a blow does to the body: a squeeze that shakes like a jelly. */
const JELLY = { pull: 420, brake: 0.32 };
const JELLY_PUSH = 5.5;

const STILL: Course = { ahead: 0, up: 0, turning: 0 };

/** From 0 to 1, how much of the fuse of a bomb is burnt. */
function fuseOf(enemy: ShownEnemy): number {
  const { action, actionSeconds, kind } = enemy;

  if (!ENEMIES[kind].explodes) {
    return 0;
  }

  return action.kind === "windup"
    ? MathUtils.clamp(actionSeconds / warningSeconds(action.attack, enemy.isAngry), 0, 1)
    : Number(action.kind === "attack");
}

/** The same action twice in a row, as in three dashes, has another name each time. */
function nameOf({ action, attacksDone }: ShownEnemy): string {
  return `${action.kind}-${attacksDone}`;
}

function holdOf({ action, actionSeconds }: ShownEnemy): Hold | null {
  return action.kind === "frozen"
    ? { seconds: actionSeconds, left: action.seconds - actionSeconds }
    : null;
}

export interface EnemyFigure {
  object: Group;
  show: (enemy: ShownEnemy, time: number, seconds: number) => void;
  /** Shines and squeezes for a moment. */
  hit: () => void;
  /** The light line around who is aimed at. */
  showHalo: (isShown: boolean) => void;
}

function isSkin(part: Object3D): part is SkinnedMesh {
  return part instanceof SkinnedMesh;
}

/** Paints one body. Each has its own paint, because each one shines alone when it is hit. */
function paintBody(body: Object3D, tint: EnemyTint): MeshToonNodeMaterial[] {
  const skins: SkinnedMesh[] = [];

  body.traverse((part) => {
    if (isSkin(part)) {
      skins.push(part);
    }
  });

  return skins.map((skin) => {
    paintSkin(skin);

    const material: unknown = skin.material;

    if (!(material instanceof MeshToonNodeMaterial)) {
      throw new Error(`The part "${skin.name}" of an enemy has no toon paint.`);
    }

    // The bodies that are built here have their colors in the corners, and not in a picture.
    material.colorNode = tint.recolor(
      material.map === null ? attribute<"vec3">("color", "vec3") : texture(material.map).rgb,
    );

    material.emissive.copy(FLASH_COLOR);
    material.emissiveIntensity = 0;

    return material;
  });
}

/** What goes with a body, made from the same shapes and paints for everybody. */
interface Extras {
  readonly ice: IceBlock;
  readonly headwear: Headwear;
}

function createLimbs(model: Object3D, kind: EnemyKind): Limbs {
  if (kind === "cajuBravo") {
    return new RootedJoints(model);
  }

  return isBoss(kind) ? new BossJoints(model, kind) : new FruitLimbs(model);
}

/** Who is stuck to the wall turns only a little, and the arms do the rest. */
const ROOTED_TURN = 0.4;

class Figure implements EnemyFigure {
  readonly object = new Group();
  readonly showHalo: EnemyFigure["showHalo"];
  private readonly spin = new Group();
  private readonly body: Bone;
  private readonly limbs: Limbs;
  private readonly paints: MeshToonNodeMaterial[];
  /** What changes little by little. */
  private readonly shown = { stretch: 1, tilt: 0, sway: 0, lift: 0 };
  private readonly walked = { meters: 0, share: 0 };
  private stance: Stance = STANDING;
  /** Which action the last pose was of. */
  private doing = "";
  private readonly turn = new Handover();
  private readonly flip = new Handover();
  private readonly jelly: Spring = { at: 0, speed: 0 };
  /** Where it was in the last picture. */
  private readonly before = { x: 0, z: 0, high: 0, heading: 0 };
  private readonly scale: number;
  private readonly kind: EnemyKind;
  private readonly tint = createEnemyTint();
  private readonly headwear: Headwear;
  private readonly ice: IceBlock;
  private readonly gear: Gear | null;
  private phase: Phase | null = null;
  private id = "";
  private flash = 0;
  private cold = 0;

  constructor(model: Object3D, kind: EnemyKind, { ice, headwear }: Extras) {
    this.kind = kind;
    this.ice = ice;
    this.headwear = headwear;
    this.scale = sizeOf(kind);
    this.body = requireBone(model, "body");
    this.limbs = createLimbs(model, kind);
    this.paints = paintBody(model, this.tint);

    this.gear = createGear(kind);
    this.limbs.head.add(headwear.object);

    if (this.gear !== null) {
      this.limbs.head.add(this.gear.object);
    }

    this.showHalo = createHalo(model);

    this.object.rotation.order = "YXZ"; // it leans to its own side, wherever it looks
    this.spin.position.y = MIDDLE;
    model.position.y = -MIDDLE;
    this.spin.add(model);
    this.object.add(this.spin, ice.object);
  }

  hit(): void {
    this.flash = 1;
    this.jelly.speed = -JELLY_PUSH;
  }

  show(enemy: ShownEnemy, time: number, seconds: number): void {
    if (this.id !== enemy.id) {
      this.id = enemy.id;
      this.forget(enemy, stanceOf(enemy, time));
    }

    if (this.phase !== enemy.phase) {
      this.wear(enemy.phase);
    }

    moveSpring(this.jelly, 0, JELLY, seconds);
    this.bend(enemy, time, seconds);
    this.place(enemy, this.stance);
    this.flash *= Math.exp(-FLASH_FADE_PER_SECOND * seconds);
    this.glow(enemy, time);
    this.headwear.burn(fuseOf(enemy), time);
    this.gear?.show(enemy.action.kind, this.stance.limbs, time, seconds);
    this.chill(enemy, seconds);
    this.ice.show(holdOf(enemy));
  }

  /** The ice holds it in the middle of whatever it was doing. */
  private bend(enemy: ShownEnemy, time: number, seconds: number): void {
    const course = this.courseOf(enemy, seconds);

    if (enemy.action.kind === "frozen") {
      return;
    }

    const share = Math.min(Math.abs(course.ahead) / WALKING, 1);
    const { walked, shown } = this;

    walked.meters += course.ahead * seconds;
    walked.share = MathUtils.damp(walked.share, share, WALK_CHANGE_PER_SECOND, seconds);
    this.stance = this.settle(enemy, stanceOf(enemy, time, walked), seconds);

    const { stretch, tilt, sway, lift } = this.stance;

    shown.stretch = MathUtils.damp(shown.stretch, stretch, POSE_PER_SECOND, seconds);
    shown.tilt = MathUtils.damp(shown.tilt, tilt, POSE_PER_SECOND, seconds);
    shown.sway = MathUtils.damp(shown.sway, sway, SWAY_PER_SECOND, seconds);
    shown.lift = MathUtils.damp(shown.lift, lift, LIFT_PER_SECOND, seconds);
    this.limbs.move(this.stance, course, time, seconds);
  }

  /** An attack may end with its back to the front. The next pose takes the body from there. */
  private settle(enemy: ShownEnemy, stance: Stance, seconds: number): Stance {
    const doing = nameOf(enemy);
    const isNew = doing !== this.doing;

    this.doing = doing;

    return {
      ...stance,
      turn: this.turn.follow(stance.turn, isNew, seconds),
      flip: this.flip.follow(stance.flip, isNew, seconds),
    };
  }

  private wear(phase: Phase): void {
    this.phase = phase;
    this.tint.wear(enemyLookOf(this.kind, phase));
    this.headwear.wear(phase);
  }

  private chill({ chillSteps, action }: ShownEnemy, seconds: number): void {
    const chilled = chillSteps > 0 ? CHILLED : 0;
    const goal = action.kind === "frozen" ? FROZEN : chilled;

    this.cold = MathUtils.damp(this.cold, goal, COLD_PER_SECOND, seconds);
    this.tint.chill(this.cold);
  }

  private glow(enemy: ShownEnemy, time: number): void {
    const { isAngry, action } = enemy;
    const fuse = fuseOf(enemy);
    const blink = fuse * (0.5 + 0.5 * Math.sin(fuse ** 2 * FUSE_BLINKS)) * FUSE_GLOW;
    const pulse = ANGER_STRENGTH + Math.sin(time * ANGER_PULSES_PER_SECOND) * ANGER_PULSE;
    const anger = isAngry && action.kind !== "dying" ? pulse : blink;
    const flash = this.flash * FLASH_STRENGTH;

    for (const material of this.paints) {
      material.emissive.copy(flash >= anger ? FLASH_COLOR : ANGER_COLOR);
      material.emissiveIntensity = Math.max(flash, anger);
    }
  }

  /** This drawing was of another enemy a moment ago. */
  private forget(enemy: ShownEnemy, stance: Stance): void {
    const { stretch, tilt, sway, lift } = stance;

    this.stance = stance;
    this.doing = nameOf(enemy);
    this.turn.forget(stance.turn);
    this.flip.forget(stance.flip);
    Object.assign(this.shown, { stretch, tilt, sway, lift });
    this.walked.share = 0;
    this.remember(enemy);
    this.jelly.at = 0;
    this.jelly.speed = 0;
    this.flash = 0;
    this.cold = 0;
  }

  private remember({ x, z, height, heading }: ShownEnemy): void {
    this.before.x = x;
    this.before.z = z;
    this.before.high = height;
    this.before.heading = heading;
  }

  /** How it is moving, from where it was in the last picture. */
  private courseOf(enemy: ShownEnemy, seconds: number): Course {
    if (seconds <= 0) {
      return STILL;
    }

    const { x, z, high, heading } = this.before;
    const course = {
      ahead:
        ((enemy.x - x) * Math.sin(enemy.heading) + (enemy.z - z) * Math.cos(enemy.heading)) /
        seconds,
      up: (enemy.height - high) / seconds,
      turning: turnBetween(heading, enemy.heading) / seconds,
    };

    this.remember(enemy);

    return course;
  }

  private place({ x, z, height, heading }: ShownEnemy, stance: Stance): void {
    const { size, flip, turn } = stance;
    const { lift, sway } = this.shown;
    const tall = Math.max(this.shown.stretch + this.jelly.at, 0.3);
    const wide = 1 / Math.sqrt(tall); // the same amount of fruit in another shape

    this.object.position.set(x, floorHeightAt({ x, z }) + height + lift * this.scale, z);
    const facing = ENEMIES[this.kind].isRooted ? heading * ROOTED_TURN : heading;

    this.object.rotation.set(this.shown.tilt, facing + turn, sway);
    this.object.scale.setScalar(Math.max(size, SMALLEST) * this.scale);
    this.spin.rotation.x = flip;
    this.body.scale.set(wide, tall, wide);
  }
}

/** Loads the models once. What it gives makes one more body of a kind. */
export async function loadEnemyFigures(): Promise<(kind: EnemyKind) => EnemyFigure> {
  const loader = new GLTFLoader();
  const createIceBlock = createIceBlockMaker();
  const parts = new Map(
    await Promise.all(
      Object.entries(MODELS).map(async ([name, { source, horns }]) => {
        const scene =
          typeof source === "string" ? (await loader.loadAsync(source)).scene : source();

        return [name, { scene, createHeadwear: createHeadwearMaker(horns) }] as const;
      }),
    ),
  );

  return (kind) => {
    const part = parts.get(modelOf(kind));

    if (part === undefined) {
      throw new Error(`There is no model of the enemy "${kind}".`);
    }

    return new Figure(clone(part.scene), kind, {
      ice: createIceBlock(),
      headwear: part.createHeadwear(ENEMIES[kind].explodes),
    });
  };
}
