import { type BossKind, ENEMIES, smoothstep } from "@nelcota/game";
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

/**
 * The stone one stomps, the frog hops, the golden one struts, the queen floats, the crab runs on its
 * points, the cactus rocks from side to side, the kings march and the serpent slides.
 */
const WALKS: Record<BossKind, Walk> = {
  stoneCashew: { pace: 2.6, lift: 0.06, sway: 0.11, tilt: 0.1, stride: 0.9, bounce: 0.03 },
  mudCashew: { pace: 1.5, lift: 0.4, sway: 0.03, tilt: 0.1, stride: 0.35, bounce: 0.2 },
  goldCashew: { pace: 2.7, lift: 0.06, sway: 0.05, tilt: 0.2, stride: 1, bounce: 0.03 },
  queenNut: { pace: 1, lift: 0.05, sway: 0.05, tilt: 0.12, stride: 0.3, bounce: 0.02 },
  crabCashew: { pace: 3.6, lift: 0.03, sway: 0.05, tilt: 0.04, stride: 0.55, bounce: 0.03 },
  cactusCashew: { pace: 2.4, lift: 0.07, sway: 0.16, tilt: 0.08, stride: 0.8, bounce: 0.04 },
  kingCashew: { pace: 1.9, lift: 0.05, sway: 0.08, tilt: 0.12, stride: 0.9, bounce: 0.03 },
  coconutKing: { pace: 1.9, lift: 0.06, sway: 0.1, tilt: 0.12, stride: 0.9, bounce: 0.04 },
  fireSerpent: { pace: 1.3, lift: 0.02, sway: 0.09, tilt: 0.16, stride: 0.5, bounce: 0.05 },
  cajuBravo: { pace: 0, lift: 0, sway: 0, tilt: 0, stride: 0, bounce: 0 }, // he never leaves the wall
};

const FALLEN_TILT = -1.42;

/** How far the back is from the middle of the body, in meters of the model. */
const BACKS: Record<BossKind, number> = {
  stoneCashew: 0.16,
  mudCashew: 0.34,
  goldCashew: 0.1,
  queenNut: 0.2,
  crabCashew: 0.3,
  cactusCashew: 0.2,
  kingCashew: 0.24,
  coconutKing: 0.26,
  fireSerpent: 0.34,
  cajuBravo: 0,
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

/** It gave everything that it had, and almost falls over its own knees. */
export function slump(actionSeconds: number, time: number): Stance {
  const breath = catchBreath(actionSeconds, time);
  const down = smoothstep(actionSeconds, 0, 0.4);

  return {
    ...breath,
    stretch: breath.stretch - 0.12 * down,
    tilt: 0.16 * down,
    sway: Math.sin(time * 3) * 0.08 * down,
  };
}

const TURNS_OVER_SECONDS = 0.45;

/** On its back with the belly up, and the legs in the air, until it turns over again. */
export function lieBellyUp(
  kind: BossKind,
  { lying, seconds }: { readonly lying: number; readonly seconds: number },
  time: number,
): Stance {
  const isDown =
    smoothstep(lying, 0, TURNS_OVER_SECONDS) *
    (1 - smoothstep(lying, seconds - TURNS_OVER_SECONDS, seconds));

  return {
    ...STANDING,
    lift: BACKS[kind] * isDown,
    stretch: 1 + Math.sin(time * 6.5) * 0.05 * isDown,
    tilt: FALLEN_TILT * isDown,
    sway: Math.sin(time * 5) * 0.14 * isDown,
    steps: Math.sin(time * 13) * isDown,
    fists: isDown,
    voice: (0.3 + Math.sin(time * 6.5) * 0.2) * isDown,
  };
}

/** His arms leave the floor first, and then he roars with all that is in him. */
const RISE = { armsStart: 2.9, armsEnd: 4.4, roars: 4.7, ends: 6.4 } as const;

/** Wakes up in the dark. The eyes come before anything else. */
export function riseFromTheWall(seconds: number, time: number): Stance {
  const arms = smoothstep(seconds, RISE.armsStart, RISE.armsEnd);
  const roars = hill(seconds, RISE.roars, RISE.ends);

  return {
    ...STANDING,
    fling: -arms * (1 - smoothstep(seconds, RISE.roars, RISE.roars + 0.4)),
    fists: arms,
    stretch: 1 + roars * 0.07,
    sway: Math.sin(time * 52) * 0.012 * roars,
    bow: 0.12 * roars, // over them, and not to the roof, where nobody sees his face
    voice: roars,
  };
}

/** What was a giant dries, shakes and shrinks, until it is only a chestnut. */
function wither(share: number): Stance {
  const gone = smoothstep(share, 0.3, 1);

  return {
    ...STANDING,
    size: Math.max(1 - gone, 0.02),
    stretch: 1 - hill(share, 0, 0.3) * 0.12 + hill(share, 0.3, 1) * 0.1,
    turn: gone ** 2 * Math.PI * 2,
    sway: Math.sin(share * 60) * 0.05 * (1 - gone),
    limbs: 1 - smoothstep(share, 0.15, 0.6),
    fists: 1,
    bow: 0.4 * hill(share, 0, 0.9),
    voice: hill(share, 0, 0.5),
  };
}

/** Staggers, falls on its back and goes away. */
export function fallDefeated(kind: BossKind, share: number): Stance {
  if (ENEMIES[kind].isRooted) {
    return wither(share);
  }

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
