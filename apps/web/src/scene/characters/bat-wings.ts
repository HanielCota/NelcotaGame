import { NIGHTFALL, RUN_METERS_PER_SECOND, STEP_SECONDS } from "@nelcota/game";
import {
  CatmullRomCurve3,
  Euler,
  MathUtils,
  Mesh,
  type Object3D,
  Quaternion,
  TubeGeometry,
  Vector3,
} from "three";
import { uniform } from "three/tsl";
import type { Material } from "three/webgpu";

import { BLOOD } from "../bats/blood-paint";
import { DRAW_ORDER } from "../drawing/draw-order";
import { moveSpring, type Spring } from "../drawing/motion/spring";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { Pose } from "./pose";

/** How many times bigger each wing is while the night lasts. */
const NIGHT_SCALE = 1.7;
const GROWS = { pull: 120, brake: 0.62 } as const;

/** They start to open a little before the blow lands, and are back to their size when the night ends. */
const OPENS_AT = NIGHTFALL.landsAt - 0.2;
const CLOSES_SECONDS = 0.35;

/** How far the wings beat, in radians, and how many times in a second. */
const REST_BEAT = { wide: 0.07, perSecond: 0.3 };
const RUN_BEAT = { wide: 0.16, perSecond: 1.6 };
const NIGHT_BEAT = { wide: 0.2, perSecond: 0.55 };

/** Back against the body in a roll or on the ground, and up in the night. */
const FOLDED = 1.05;
const FOLD_CHANGE_PER_SECOND = 16;
const NIGHT_LIFT = 0.2;

/** The border of the left wing in the model, in meters from its bone. */
const BORDER = [
  [0.02, 0.06],
  [0.15, 0.115],
  [0.2, 0.2],
  [0.15, 0.322],
  [0.27, 0.303],
  [0.4, 0.215],
  [0.49, 0.1],
  [0.528, -0.01],
] as const;

/** The model bends each wing back in this way, so the light has to follow it. */
function sweptBack(x: number): number {
  return -x * 0.34 - 0.07 * Math.sin(Math.min(x / 0.53, 1) * Math.PI);
}

function createBorder(side: number, material: Material): Mesh {
  const points = BORDER.map(([x, y]) => new Vector3(x * side, y, sweptBack(x)));
  const line = new Mesh(
    new TubeGeometry(new CatmullRomCurve3(points, false, "centripetal"), 40, 0.0125, 5),
    material,
  );

  line.renderOrder = DRAW_ORDER.effect;
  line.frustumCulled = false;

  return line;
}

interface Wing {
  bone: Object3D;
  rest: Quaternion;
  /** 1 for her left, and -1 for her right. */
  side: number;
}

function findWing(body: Object3D, name: string, side: number): Wing {
  const bone = body.getObjectByName(name);

  if (bone === undefined) {
    throw new Error(`The model of the vampire maid has no "${name}" bone.`);
  }

  return { bone, rest: bone.quaternion.clone(), side };
}

function isNight({ night, action, actionSeconds }: Pose): boolean {
  if (action.kind === "nightfall" && actionSeconds >= OPENS_AT) {
    return true;
  }

  return (night?.steps ?? 0) * STEP_SECONDS > CLOSES_SECONDS;
}

/** The two wings at her back. They beat slowly, close in a roll, and grow while the night lasts. */
export class BatWings {
  private readonly wings: readonly Wing[];
  private readonly glow = uniform(0);
  private readonly borders: readonly Mesh[];
  private readonly grown: Spring = { at: 0, speed: 0 };
  private readonly turn = new Quaternion();
  private readonly angles = new Euler();
  private folded = 0;
  private beat = 0;

  constructor(body: Object3D) {
    const material = createGlowPaint({ colorNode: paint(BLOOD.bright), opacityNode: this.glow });

    this.wings = [findWing(body, "wingLeft", 1), findWing(body, "wingRight", -1)];
    this.borders = this.wings.map(({ bone, side }) => {
      const border = createBorder(side, material);

      bone.add(border);

      return border;
    });
  }

  update(pose: Pose, seconds: number): void {
    const isFolded = pose.action.kind === "dodge" || pose.action.kind === "fallen";
    const grown = moveSpring(this.grown, isNight(pose) ? 1 : 0, GROWS, seconds);
    const night = MathUtils.clamp(grown, 0, 1);
    const run = MathUtils.clamp(pose.speed / RUN_METERS_PER_SECOND, 0, 1);

    this.folded = MathUtils.damp(this.folded, isFolded ? 1 : 0, FOLD_CHANGE_PER_SECOND, seconds);
    this.beat += this.mixBeat("perSecond", run, night) * seconds * Math.PI * 2;
    this.glow.value = night;

    const open = Math.sin(this.beat) * this.mixBeat("wide", run, night) * (1 - this.folded);

    for (const { bone, rest, side } of this.wings) {
      this.angles.set(0, (open + this.folded * FOLDED) * side, night * NIGHT_LIFT * side);
      bone.quaternion.copy(rest).multiply(this.turn.setFromEuler(this.angles));
      bone.scale.setScalar(MathUtils.lerp(1, NIGHT_SCALE, grown));
    }

    for (const border of this.borders) {
      border.visible = night > 0.02;
    }
  }

  private mixBeat(part: "wide" | "perSecond", run: number, night: number): number {
    const usual = MathUtils.lerp(REST_BEAT[part], RUN_BEAT[part], run);

    return MathUtils.lerp(usual, NIGHT_BEAT[part], night);
  }
}
