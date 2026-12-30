import { type BossKind, smoothstep } from "@nelcota/game";
import { MathUtils } from "three";

import { hill, jelly, type Stance, STANDING } from "./pose";

interface Walk {
  /** In radians per meter: the legs of who is big take longer steps. */
  readonly pace: number;
  readonly lift: number;
  readonly sway: number;
  readonly tilt: number;
  /** How far the feet go, from 0 to 1. */
  readonly stride: number;
  /** The body gets longer in the air and shorter on the ground. */
  readonly bounce: number;
}

/** The stone one stomps, the frog hops, the golden one struts, the queen floats and the king marches. */
const WALKS: Record<BossKind, Walk> = {
  stoneCashew: { pace: 2.6, lift: 0.06, sway: 0.11, tilt: 0.1, stride: 0.9, bounce: 0.03 },
  mudCashew: { pace: 1.5, lift: 0.4, sway: 0.03, tilt: 0.1, stride: 0.35, bounce: 0.2 },
  goldCashew: { pace: 2.7, lift: 0.06, sway: 0.05, tilt: 0.2, stride: 1, bounce: 0.03 },
  queenNut: { pace: 1, lift: 0.05, sway: 0.05, tilt: 0.12, stride: 0.3, bounce: 0.02 },
  kingCashew: { pace: 1.9, lift: 0.05, sway: 0.08, tilt: 0.12, stride: 0.9, bounce: 0.03 },
};

const FALLEN_TILT = -1.42;

/** How far the back is from the middle of the body, in meters of the model. */
const BACKS: Record<BossKind, number> = {
  stoneCashew: 0.16,
  mudCashew: 0.34,
  goldCashew: 0.1,
  queenNut: 0.2,
  kingCashew: 0.24,
};

export function walkAsBoss(kind: BossKind, meters: number): Stance {
  const { pace, lift, sway, tilt, stride, bounce } = WALKS[kind];
  const beat = meters * pace;
  const high = Math.abs(Math.sin(beat));

  return {
    ...STANDING,
    lift: high * lift,
    stretch: 1 + (high - 0.5) * bounce,
    tilt,
    sway: Math.sin(beat) * sway,
    steps: Math.sin(beat) * stride,
    fists: 0.12,
  };
}

/** At peace it breathes and looks around its place. */
export function guard(rhythm: number, time: number): Stance {
  return {
    ...STANDING,
    stretch: 1 + Math.sin(time * 2.3 + rhythm) * 0.015,
    look: Math.sin(time * 0.55 + rhythm) * 0.5 * smoothstep(Math.sin(time * 0.31), -0.2, 0.4),
  };
}

/** After an attack it bends and breathes hard: this is the time to hit it. */
export function catchBreath(actionSeconds: number, time: number): Stance {
  const tired = smoothstep(actionSeconds, 0.1, 0.5);

  return {
    ...STANDING,
    stretch: jelly(actionSeconds, 0.16),
    bow: tired * (0.42 + Math.sin(time * 6.5) * 0.09),
    voice: tired * (0.2 + Math.sin(time * 6.5) * 0.2),
    steps: 0.12,
  };
}

/** Staggers, falls on its back and goes away. */
export function fallDefeated(kind: BossKind, share: number): Stance {
  const falling = MathUtils.clamp((share - 0.16) / 0.34, 0, 1);
  const size = 1 - smoothstep(share, 0.76, 1);

  return {
    ...STANDING,
    lift: BACKS[kind] * falling ** 2 * size,
    size,
    stretch: 1 - hill(share, 0, 0.16) * 0.12 - hill(share, 0.5, 0.64) * 0.1,
    tilt: FALLEN_TILT * falling ** 2 + hill(share, 0.5, 0.68) * 0.14,
    bow: -hill(share, 0, 0.5) * 0.3,
    fists: falling,
    steps: 0.4 * (1 - falling),
    voice: hill(share, 0, 0.55),
  };
}
