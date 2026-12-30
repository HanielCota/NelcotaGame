import {
  type AttackKind,
  ATTACKS,
  ENEMIES,
  type Motion,
  smoothstep,
  warningSeconds,
} from "@nelcota/game";
import { MathUtils } from "three";

import { hill, jelly, type Stance, STANDING } from "../pose";
import type { ShownEnemy } from "../stance";

/** A bomb swells while its fuse burns. */
export const SWOLLEN = 0.35;

/** The arms start to come down this long before a blow lands. */
const SWING_SECONDS = 0.22;

const LANDING_FORCE = 0.38;
const RUN_BEAT = 26; // in radians per second
const ROLL_TURNS = 2;
const ON_ITS_BELLY = 1.25;

/** The attacks in which the whole body goes around, and how many times. */
const SPINS: Partial<Record<AttackKind, number>> = {
  mudSpin: 3,
  crownRays: 2,
  petalBurst: 1,
  doubleFist: 0.5,
  royalFists: 0.5,
};

/** Swells and shakes harder and harder. */
function swell(share: number, time: number): Stance {
  return {
    ...STANDING,
    size: 1 + share * SWOLLEN,
    stretch: 1 + Math.sin(time * 34) * 0.05 * share,
    sway: Math.sin(time * 62) * 0.09 * share,
    fists: 1,
  };
}

/** Gathers strength: who leaps goes down, who runs leans back, and the others take the arms back. */
export function warnStance({ kind, action, actionSeconds, isAngry }: ShownEnemy, time: number) {
  if (action.kind !== "windup") {
    return STANDING;
  }

  const { attack } = action;
  const share = MathUtils.clamp(actionSeconds / warningSeconds(attack, isAngry), 0, 1);

  if (ENEMIES[kind].explodes) {
    return swell(share, time);
  }

  const { motion } = ATTACKS[attack];
  const isStill = motion.kind === "still";
  const isRunning = motion.kind === "charge";

  return {
    ...STANDING,
    stretch: 1 - smoothstep(share, 0, 0.8) * (isStill ? 0.14 : 0.34),
    tilt: (isRunning ? -0.4 : -0.22) * smoothstep(share, 0, 0.7),
    sway: Math.sin(time * 50) * 0.025 * share,
    // It scratches the ground with one foot before it runs.
    steps: isRunning ? Math.sin(share * Math.PI * 5) * 0.5 : 0,
    fists: smoothstep(share, 0, 0.6) * (isStill ? 0.75 : 1),
    fling: isStill ? -smoothstep(share, 0, 0.7) : 0,
  };
}

function leap(seconds: number, flight: number): Stance {
  const share = seconds / flight;

  if (share >= 1) {
    return { ...STANDING, stretch: jelly(seconds - flight, LANDING_FORCE), fists: 0.4 };
  }

  return {
    ...STANDING,
    stretch: MathUtils.lerp(1.2, 1.08, share),
    tilt: MathUtils.lerp(-0.25, 0.45, share),
    steps: 0.6,
    fists: 1,
  };
}

function jump(seconds: number, landings: readonly number[]): Stance {
  const next = landings.find((landsAt) => landsAt > seconds);
  const last = landings.findLast((landsAt) => landsAt <= seconds);
  const landed = last === undefined ? 0 : jelly(seconds - last, LANDING_FORCE) - 1;

  if (next === undefined) {
    return { ...STANDING, stretch: 1 + landed, fists: 0.3 };
  }

  const share = MathUtils.inverseLerp(last ?? 0, next, seconds);

  return {
    ...STANDING,
    stretch: 1 + landed + hill(share, 0.15, 0.9) * 0.2,
    tilt: MathUtils.lerp(-0.2, 0.3, share),
    steps: hill(share, 0.1, 1) * 0.7,
    fists: 1,
    // Both fists go down together with the body.
    fling: smoothstep(share, 0.7, 1),
  };
}

function charge(attack: AttackKind, seconds: number, motion: Motion): Stance {
  const all = motion.kind === "charge" ? motion.seconds : 1;
  const share = MathUtils.clamp(seconds / all, 0, 1);

  if (attack === "boulder") {
    return { ...STANDING, flip: smoothstep(share, 0, 1) * ROLL_TURNS * Math.PI * 2, limbs: 0.35 };
  }

  if (attack === "mudSlide") {
    return { ...STANDING, flip: smoothstep(share, 0, 0.25) * ON_ITS_BELLY, fists: 1, fling: 0.6 };
  }

  return {
    ...STANDING,
    stretch: 1.06,
    tilt: 0.55,
    steps: Math.sin(seconds * RUN_BEAT),
    fists: 0.5,
    fling: 0.7,
  };
}

/** The arms go down with each blow, and up again before the next one. */
function strike(attack: AttackKind, seconds: number, landings: readonly number[]): Stance {
  const next = landings.find((landsAt) => landsAt > seconds);
  const last = landings.findLast((landsAt) => landsAt <= seconds);
  const after = last === undefined ? 0 : Math.exp(-(seconds - last) * 6);
  const coming =
    next === undefined ? 0 : 1 - MathUtils.clamp((next - seconds) / SWING_SECONDS, 0, 1);
  const isRaised = next !== undefined;
  const all = landings.at(-1) ?? 1;

  return {
    ...STANDING,
    stretch: 1 + coming * 0.12 - after * 0.12,
    turn: smoothstep(seconds / all, 0, 1) * (SPINS[attack] ?? 0) * Math.PI * 2,
    tilt: 0.3 * Math.max(coming, after),
    fists: isRaised ? 0.75 : 0.75 * after,
    fling: MathUtils.lerp(isRaised ? MathUtils.lerp(-1, 1, after) : after, 1, coming),
  };
}

export function attackStance({ kind, action, actionSeconds }: ShownEnemy): Stance {
  if (ENEMIES[kind].explodes || action.kind !== "attack") {
    return { ...STANDING, size: 1 + SWOLLEN, fists: 1 };
  }

  const { attack } = action;
  const { motion, zones } = ATTACKS[attack];

  switch (motion.kind) {
    case "leap":
      return leap(actionSeconds, motion.seconds);
    case "jumps":
      return jump(actionSeconds, motion.landings);
    case "charge":
      return charge(attack, actionSeconds, motion);
    case "still": {
      const landings = [...new Set(zones(action).map(({ landsAt }) => landsAt))].toSorted(
        (one, other) => one - other,
      );

      return strike(attack, actionSeconds, landings);
    }
  }
}
