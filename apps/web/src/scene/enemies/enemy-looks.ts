import { type BossKind, ENEMIES, type EnemyKind, type Phase } from "@nelcota/game";
import { Color, type Texture } from "three";
import { mix, saturation, texture, uniform, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import cashewUrl from "../../../assets/models/enemies/cashew.glb";
import greenNutUrl from "../../../assets/models/enemies/green-nut.glb";

/** The bodies that somebody modeled. A boss is one of them, bigger and in another color. */
export const MODELS = { cashew: cashewUrl, greenNut: greenNutUrl } as const;

export type ModelName = keyof typeof MODELS;

/** Where a crown rests on a model, in its meters. */
export interface CrownFit {
  readonly radius: number;
  readonly x: number;
  readonly y: number;
}

/** The crown of a cashew goes around its nut, and the one of a green nut stays on its head. */
export const CROWN_FITS: Record<ModelName, CrownFit> = {
  cashew: { radius: 0.29, x: 0, y: 1 },
  greenNut: { radius: 0.17, x: 0.12, y: 1.27 },
};

/** The color of a boss in one phase is not the one of its model. The fruits change too. */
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
    stoneCashew: { saturation: 0.1, tint: "#c9d3e2", light: 2.6 },
    mudCashew: { saturation: 0.4, tint: "#a58a5e", light: 1.9 },
    goldCashew: { saturation: 0.4, tint: "#ffcf3d", light: 2.8 },
    queenNut: { saturation: 0.45, tint: "#e79bff", light: 1.3 },
    kingCashew: { saturation: 1.1, tint: "#d9506a", light: 1.25 },
  },
  2: {
    cashew: { saturation: 0.5, tint: "#c4703f", light: 1.8 },
    greenNut: { saturation: 0.3, tint: "#e8b45c", light: 1.2 },
    bombCashew: { saturation: 0.3, tint: "#93352b", light: 2.6 },
    stoneCashew: { saturation: 0.1, tint: "#d9705a", light: 2.4 },
    mudCashew: { saturation: 0.25, tint: "#ffc493", light: 2.4 },
    goldCashew: { saturation: 0.35, tint: "#c26a3a", light: 2 },
    queenNut: { saturation: 0.2, tint: "#ff7440", light: 2.1 },
    kingCashew: { saturation: 0.9, tint: "#ff8a3d", light: 1.7 },
  },
  3: {
    cashew: { saturation: 0.2, tint: "#9db2ff", light: 3.6 },
    greenNut: { saturation: 0.2, tint: "#9fe6f2", light: 2.1 },
    bombCashew: { saturation: 0.3, tint: "#7a4cc8", light: 2.8 },
    stoneCashew: { saturation: 0, tint: "#6fdcff", light: 3.2 },
    mudCashew: { saturation: 0, tint: "#b9b4d9", light: 2.4 },
    goldCashew: { saturation: 0, tint: "#eef4ff", light: 3.8 },
    queenNut: { saturation: 0.2, tint: "#b08cff", light: 2.9 },
    kingCashew: { saturation: 0.2, tint: "#cf8cff", light: 3.6 },
  },
};

export function isBoss(kind: EnemyKind): kind is BossKind {
  return ENEMIES[kind].isBoss;
}

export function modelOf(kind: EnemyKind): ModelName {
  return kind === "greenNut" || kind === "queenNut" ? "greenNut" : "cashew";
}

/** How many times bigger than its model, so the drawing fills the circle that the match uses. */
export function sizeOf(kind: EnemyKind): number {
  return ENEMIES[kind].radius / ENEMIES[modelOf(kind)].radius;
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
