import { ENEMIES, type EnemyKind, type MiniBossKind } from "@nelcota/game";
import { Color, type Texture } from "three";
import { saturation, texture, uniform } from "three/tsl";
import type { Node } from "three/webgpu";

import cashewUrl from "../../../assets/models/enemies/cashew.glb";
import greenNutUrl from "../../../assets/models/enemies/green-nut.glb";

/** The bodies that somebody modeled. A mini boss is one of them, bigger and in another color. */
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

interface MiniBossLook {
  readonly model: ModelName;
  /** From 0, gray, to 1, the colors of the model. */
  readonly saturation: number;
  readonly tint: string;
  /** More than 1 gives back the light that a gray fruit loses. */
  readonly light: number;
}

export const MINI_BOSS_LOOKS: Record<MiniBossKind, MiniBossLook> = {
  stoneCashew: { model: "cashew", saturation: 0.1, tint: "#c9d3e2", light: 2.6 },
  mudCashew: { model: "cashew", saturation: 0.4, tint: "#a58a5e", light: 1.9 },
  goldCashew: { model: "cashew", saturation: 0.4, tint: "#ffcf3d", light: 2.8 },
  queenNut: { model: "greenNut", saturation: 0.45, tint: "#e79bff", light: 1.3 },
};

export function isMiniBoss(kind: EnemyKind): kind is MiniBossKind {
  return ENEMIES[kind].isMiniBoss;
}

export function modelOf(kind: EnemyKind): ModelName {
  return isMiniBoss(kind) ? MINI_BOSS_LOOKS[kind].model : kind;
}

/** How many times bigger than its model, so the drawing fills the circle that the match uses. */
export function sizeOf(kind: EnemyKind): number {
  return ENEMIES[kind].radius / ENEMIES[modelOf(kind)].radius;
}

/** The colors of the model, changed for this mini boss. */
export function tintPicture(picture: Texture, kind: MiniBossKind): Node<"vec3"> {
  const { saturation: share, tint, light } = MINI_BOSS_LOOKS[kind];

  return saturation(texture(picture).rgb, share).mul(
    uniform(new Color(tint).multiplyScalar(light)),
  );
}
