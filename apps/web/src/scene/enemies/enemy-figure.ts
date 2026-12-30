import { ENEMIES, type EnemyKind, floorHeightAt, type Phase, warningSeconds } from "@nelcota/game";
import { Bone, Color, Group, MathUtils, type Object3D, SkinnedMesh } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { MeshToonNodeMaterial } from "three/webgpu";

import { paintSkin } from "../characters/skin";
import { createHalo } from "../drawing/paint/halo";
import {
  createEnemyTint,
  CROWN_FITS,
  ENEMY_LOOKS,
  type EnemyTint,
  isBoss,
  modelOf,
  MODELS,
  sizeOf,
} from "./enemy-looks";
import { createIceBlockMaker, type IceBlock } from "./ice-block";
import type { Stance } from "./pose";
import { type ShownEnemy, stanceOf } from "./stance";
import { createHeadwearMaker, type Headwear } from "./wear/headwear";

/** Bones that the models bring. The left one is on the side of positive x. */
const ARMS = [
  { name: "armLeft", side: 1 },
  { name: "armRight", side: -1 },
] as const;
const LEGS = [
  { name: "legLeft", side: 1 },
  { name: "legRight", side: -1 },
] as const;

/** The somersaults turn around this height, in meters. */
const MIDDLE = 0.62;

/** Bones with no size at all have no direction, and the light on them would be a black spot. */
const SMALLEST = 0.001;

/** How far each part turns, in radians. */
const STRIDE = 0.75;
const ARM_STRIDE = 0.55;
const FLING = 1.5;
const ARM_DOWN = -0.25;
const ARM_UP = 1.25;

/** How fast a pose changes into the next one, so nothing jumps. */
const POSE_PER_SECOND = 26;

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
const JELLY_PULL = 420;
const JELLY_BRAKE = 13;
const JELLY_PUSH = 5.5;
const LONGEST_STEP = 1 / 120;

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

export interface EnemyFigure {
  object: Group;
  show: (enemy: ShownEnemy, time: number, seconds: number) => void;
  /** Shines and squeezes for a moment. */
  hit: () => void;
  /** The light line around who is aimed at. */
  showHalo: (isShown: boolean) => void;
}

function isBone(part: Object3D | undefined): part is Bone {
  return part instanceof Bone;
}

function requireBone(body: Object3D, name: string): Bone {
  const bone = body.getObjectByName(name);

  if (!isBone(bone)) {
    throw new Error(`The model of an enemy has no "${name}" bone.`);
  }

  return bone;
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

    if (material.map !== null) {
      material.colorNode = tint.recolor(material.map);
    }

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

class Figure implements EnemyFigure {
  readonly object = new Group();
  readonly showHalo: EnemyFigure["showHalo"];
  private readonly spin = new Group();
  private readonly body: Bone;
  private readonly arms: { bone: Bone; side: number }[];
  private readonly legs: { bone: Bone; side: number }[];
  private readonly paints: MeshToonNodeMaterial[];
  /** What changes little by little. */
  private readonly shown = { stretch: 1, tilt: 0, fists: 0 };
  private readonly jelly = { size: 0, speed: 0 };
  private readonly scale: number;
  private readonly kind: EnemyKind;
  private readonly tint = createEnemyTint();
  private readonly headwear: Headwear;
  private readonly ice: IceBlock;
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
    this.arms = ARMS.map(({ name, side }) => ({ bone: requireBone(model, name), side }));
    this.legs = LEGS.map(({ name, side }) => ({ bone: requireBone(model, name), side }));
    this.paints = paintBody(model, this.tint);

    this.body.add(headwear.object);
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
    const stance = stanceOf(enemy, time);

    if (this.id !== enemy.id) {
      this.id = enemy.id;
      this.forget(stance);
    }

    if (this.phase !== enemy.phase) {
      this.wear(enemy.phase);
    }

    this.shake(seconds);
    this.shown.stretch = MathUtils.damp(
      this.shown.stretch,
      stance.stretch,
      POSE_PER_SECOND,
      seconds,
    );
    this.shown.tilt = MathUtils.damp(this.shown.tilt, stance.tilt, POSE_PER_SECOND, seconds);
    this.shown.fists = MathUtils.damp(this.shown.fists, stance.fists, POSE_PER_SECOND, seconds);
    this.place(enemy, stance);
    this.moveLimbs(stance);
    this.flash *= Math.exp(-FLASH_FADE_PER_SECOND * seconds);
    this.glow(enemy, time);
    this.headwear.burn(fuseOf(enemy), time);
    this.chill(enemy, seconds);
    this.ice.show(enemy);
  }

  private wear(phase: Phase): void {
    this.phase = phase;
    this.tint.wear(ENEMY_LOOKS[phase][this.kind]);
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
  private forget({ stretch, tilt, fists }: Stance): void {
    this.shown.stretch = stretch;
    this.shown.tilt = tilt;
    this.shown.fists = fists;
    this.jelly.size = 0;
    this.jelly.speed = 0;
    this.flash = 0;
    this.cold = 0;
  }

  private shake(seconds: number): void {
    const steps = Math.ceil(seconds / LONGEST_STEP);

    for (let step = 0; step < steps; step += 1) {
      const pull = this.jelly.size * JELLY_PULL + this.jelly.speed * JELLY_BRAKE;

      this.jelly.speed -= pull * (seconds / steps);
      this.jelly.size += this.jelly.speed * (seconds / steps);
    }
  }

  private place({ x, z, height, heading }: ShownEnemy, stance: Stance): void {
    const { lift, size, flip, turn, sway } = stance;
    const tall = Math.max(this.shown.stretch + this.jelly.size, 0.3);
    const wide = 1 / Math.sqrt(tall); // the same amount of fruit in another shape

    this.object.position.set(x, floorHeightAt({ x, z }) + height + lift * this.scale, z);
    this.object.rotation.set(this.shown.tilt, heading + turn, sway);
    this.object.scale.setScalar(Math.max(size, SMALLEST) * this.scale);
    this.spin.rotation.x = flip;
    this.body.scale.set(wide, tall, wide);
  }

  private moveLimbs({ limbs, steps, fling }: Stance): void {
    const size = Math.max(limbs, SMALLEST);
    const raised = MathUtils.lerp(ARM_DOWN, ARM_UP, this.shown.fists);

    for (const { bone, side } of this.legs) {
      bone.scale.setScalar(size);
      bone.rotation.x = steps * side * STRIDE;
    }

    for (const { bone, side } of this.arms) {
      bone.scale.setScalar(size);
      bone.rotation.set(-steps * side * ARM_STRIDE - fling * FLING, 0, raised * side);
    }
  }
}

/** Loads the models once. What it gives makes one more body of a kind. */
export async function loadEnemyFigures(): Promise<(kind: EnemyKind) => EnemyFigure> {
  const loader = new GLTFLoader();
  const [cashew, greenNut] = await Promise.all([
    loader.loadAsync(MODELS.cashew),
    loader.loadAsync(MODELS.greenNut),
  ]);
  const scenes = { cashew: cashew.scene, greenNut: greenNut.scene };

  const createIceBlock = createIceBlockMaker();
  const createHeadwear = {
    cashew: createHeadwearMaker(CROWN_FITS.cashew),
    greenNut: createHeadwearMaker(CROWN_FITS.greenNut),
  };

  return (kind) => {
    const model = modelOf(kind);

    return new Figure(clone(scenes[model]), kind, {
      ice: createIceBlock(),
      headwear: createHeadwear[model]({
        isCrowned: isBoss(kind),
        hasFuse: ENEMIES[kind].explodes,
      }),
    });
  };
}
