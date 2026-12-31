import { type BossKind, ENEMIES, type EnemyKind, type Phase } from "@nelcota/game";
import { Color, type Texture } from "three";
import { mix, saturation, texture, uniform, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import cashewUrl from "../../../assets/models/enemies/cashew.glb";
import goldCashewUrl from "../../../assets/models/enemies/gold-cashew.glb";
import greenNutUrl from "../../../assets/models/enemies/green-nut.glb";
import kingCashewUrl from "../../../assets/models/enemies/king-cashew.glb";
import mudCashewUrl from "../../../assets/models/enemies/mud-cashew.glb";
import queenNutUrl from "../../../assets/models/enemies/queen-nut.glb";
import stoneCashewUrl from "../../../assets/models/enemies/stone-cashew.glb";

/** The fruits share two bodies. Their colors and what they wear tell one from the other. */
export type ModelName = BossKind | "cashew" | "greenNut";

const FRUIT_MODELS: Readonly<Record<Exclude<EnemyKind, BossKind>, "cashew" | "greenNut">> = {
  cashew: "cashew",
  greenNut: "greenNut",
  bombCashew: "cashew",
  shieldCashew: "cashew",
  rollerCashew: "cashew",
  thornNut: "greenNut",
  healerNut: "greenNut",
};

/** Where horns and crystals grow on a model, in its meters. */
export interface HornFit {
  readonly radius: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

interface Model {
  readonly url: string;
  /** From the ground on the fruits, and from the neck on the bosses. */
  readonly horns: HornFit;
}

export const MODELS: Readonly<Record<ModelName, Model>> = {
  cashew: { url: cashewUrl, horns: { radius: 0.29, x: 0, y: 1, z: 0 } },
  greenNut: { url: greenNutUrl, horns: { radius: 0.17, x: 0.12, y: 1.27, z: 0 } },
  stoneCashew: { url: stoneCashewUrl, horns: { radius: 0.2, x: 0, y: 0.03, z: -0.02 } },
  mudCashew: { url: mudCashewUrl, horns: { radius: 0.2, x: -0.05, y: 0.4, z: 0.36 } },
  goldCashew: { url: goldCashewUrl, horns: { radius: 0.2, x: 0, y: 0.42, z: -0.02 } },
  queenNut: { url: queenNutUrl, horns: { radius: 0.13, x: 0, y: 0.26, z: -0.05 } },
  kingCashew: { url: kingCashewUrl, horns: { radius: 0.24, x: 0, y: 0.24, z: -0.02 } },
};

/** The models of the bosses have this height, and the game makes each one as tall as it should be. */
const BOSS_MODEL_METERS = 1.5;
const BOSS_METERS: Record<BossKind, number> = {
  stoneCashew: 3,
  mudCashew: 2.6,
  goldCashew: 3.1,
  queenNut: 3.3,
  kingCashew: 4.8,
};

/** The first phase has the colors of the models, and the light of the others changes everybody. */
interface EnemyLook {
  /** From 0, gray, to 1, the colors of the model. */
  readonly saturation: number;
  readonly tint: string;
  /** More than 1 gives back the light that a gray fruit loses. */
  readonly light: number;
}

const OWN_COLORS: EnemyLook = { saturation: 1, tint: "#ffffff", light: 1 };

export const ENEMY_LOOKS: Readonly<Record<Phase, Readonly<Record<EnemyKind, EnemyLook>>>> = {
  1: {
    cashew: OWN_COLORS,
    greenNut: OWN_COLORS,
    bombCashew: { saturation: 0.55, tint: "#b03040", light: 2.4 },
    shieldCashew: { saturation: 0.8, tint: "#ffd9a0", light: 1.1 },
    rollerCashew: { saturation: 0.35, tint: "#ff9d2e", light: 1.9 },
    thornNut: { saturation: 0.3, tint: "#c48cf0", light: 1.7 },
    healerNut: { saturation: 0.3, tint: "#f2fff4", light: 1.7 },
    stoneCashew: OWN_COLORS,
    mudCashew: OWN_COLORS,
    goldCashew: OWN_COLORS,
    queenNut: OWN_COLORS,
    kingCashew: OWN_COLORS,
  },
  2: {
    cashew: { saturation: 0.5, tint: "#c4703f", light: 1.8 },
    greenNut: { saturation: 0.3, tint: "#e8b45c", light: 1.2 },
    bombCashew: { saturation: 0.3, tint: "#93352b", light: 2.6 },
    shieldCashew: { saturation: 0.4, tint: "#d8a05a", light: 1.7 },
    rollerCashew: { saturation: 0.3, tint: "#ff8a1f", light: 2.1 },
    thornNut: { saturation: 0.3, tint: "#d86a94", light: 1.6 },
    healerNut: { saturation: 0.35, tint: "#fff0d8", light: 1.6 },
    stoneCashew: { saturation: 0.7, tint: "#ff9c78", light: 1.35 },
    mudCashew: { saturation: 0.5, tint: "#ffb98a", light: 1.4 },
    goldCashew: { saturation: 0.6, tint: "#ff8a5c", light: 1.25 },
    queenNut: { saturation: 0.45, tint: "#ff8f4d", light: 1.4 },
    kingCashew: { saturation: 0.75, tint: "#ff9a4d", light: 1.4 },
  },
  3: {
    cashew: { saturation: 0.2, tint: "#9db2ff", light: 3.6 },
    greenNut: { saturation: 0.2, tint: "#9fe6f2", light: 2.1 },
    bombCashew: { saturation: 0.3, tint: "#7a4cc8", light: 2.8 },
    shieldCashew: { saturation: 0.25, tint: "#8fa6d8", light: 2.6 },
    rollerCashew: { saturation: 0.25, tint: "#6fd0ff", light: 2.6 },
    thornNut: { saturation: 0.25, tint: "#a56bf0", light: 1.7 },
    healerNut: { saturation: 0.3, tint: "#e8f4ff", light: 2 },
    stoneCashew: { saturation: 0.35, tint: "#7fc4ff", light: 2.1 },
    mudCashew: { saturation: 0.4, tint: "#a9a4ff", light: 2.3 },
    goldCashew: { saturation: 0.25, tint: "#b9ccff", light: 2.1 },
    queenNut: { saturation: 0.45, tint: "#a78cff", light: 2.1 },
    kingCashew: { saturation: 0.45, tint: "#b48cff", light: 2.4 },
  },
};

export function isBoss(kind: EnemyKind): kind is BossKind {
  return ENEMIES[kind].isBoss;
}

export function modelOf(kind: EnemyKind): ModelName {
  return isBoss(kind) ? kind : FRUIT_MODELS[kind];
}

/** How many times bigger than its model. A fruit fills the circle that the match uses. */
export function sizeOf(kind: EnemyKind): number {
  return isBoss(kind)
    ? BOSS_METERS[kind] / BOSS_MODEL_METERS
    : ENEMIES[kind].radius / ENEMIES[FRUIT_MODELS[kind]].radius;
}

/** The paint of one body, which changes with the phase. */
export interface EnemyTint {
  /** The colors of the model, changed. */
  readonly recolor: (picture: Texture) => Node<"vec3">;
  readonly wear: (look: EnemyLook) => void;
  /** From 0 to 1, how much of the color goes to the ice. */
  readonly chill: (share: number) => void;
}

/** The dark parts turn blue and the light ones white, so the drawing is still there. */
function ofIce(color: Node<"vec3">): Node<"vec3"> {
  return mix(vec3(0.02, 0.2, 0.75), vec3(0.45, 0.85, 1), saturation(color, 0).mul(1.6).min(1));
}

export function createEnemyTint(): EnemyTint {
  const share = uniform(1);
  const tint = uniform(new Color());
  const cold = uniform(0);

  return {
    recolor(picture) {
      const color = saturation(texture(picture).rgb, share).mul(tint);

      return mix(color, ofIce(color), cold);
    },
    wear(look) {
      share.value = look.saturation;
      tint.value.set(look.tint).multiplyScalar(look.light);
    },
    chill(amount) {
      cold.value = amount;
    },
  };
}
