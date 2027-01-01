import {
  type AttackKind,
  ATTACKS,
  ENEMIES,
  type EnemyKind,
  headingTo,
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
const ON_ITS_BELLY = 1.25;

/** The slide turns around on its belly before it comes back, and stands up at its end. */
const BELLY_TURN = { startsAt: 0.55, endsAt: 1.05 } as const;
const STANDS_UP_SECONDS = 0.25;

/** The attacks in which the whole body goes around, and how many times. */
const SPINS: Partial<Record<AttackKind, number>> = {
  mudSpin: 3,
  crownRays: 2,
  petalBurst: 1,
  doubleFist: 0.5,
  royalFists: 0.5,
  palmSweep: 1,
  armHammer: 0.5,
  spikeBurst: 1,
  closingCoils: 2,
  tideRings: 1,
};

/** The charges in which the body rolls as a ball, and how many times. */
const ROLLS: Partial<Record<AttackKind, number>> = {
  boulder: 2,
  roll: 3,
  coconutRoll: 3,
  thornRoll: 2,
};

/** The arm of each blow of an attack, in order: 1 is the left one and -1 the right one. The others use both. */
const LEADS: Partial<Record<AttackKind, readonly number[]>> = {
  royalShot: [-1],
  thornFan: [-1],
  coinFan: [1, -1],
  coinBoard: [-1, 1],
  goldenCross: [1, -1],
  wildFists: [1, -1],
  wildRush: [1],
  clawSnap: [1, -1],
  crossedClaws: [1, -1],
};

/** These throw something with the mouth or with the eyes, and their arms only help. */
const SPITS = new Set<AttackKind>([
  "mudSpit",
  "geysers",
  "greatCroak",
  "bubbleRain",
  "fireBreath",
  "blindingEyes",
  "wildRays",
  "wildBreath",
  "wildEmbers",
  "wildEyes",
]);

function leadOf(attack: AttackKind, blow: number): number {
  const leads = LEADS[attack];

  return leads?.[blow % leads.length] ?? 0;
}

/** How far the body goes to each side while an arm crosses the floor, in radians. */
const SWEEP_TURN = 0.62;
const PRESS_SECONDS = 0.18;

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

/** How much shorter the body gets before an attack. A boss has a waist to bend instead. */
function crouchOf(kind: EnemyKind, motion: Motion): number {
  if (motion.kind === "still") {
    return 0.14;
  }

  return ENEMIES[kind].isBoss ? 0.2 : 0.34;
}

/** Gathers strength: who leaps goes down, who runs leans back, and the others take the arms back. */
export function warnStance(enemy: ShownEnemy, time: number) {
  const { kind, action, actionSeconds } = enemy;

  if (action.kind !== "windup") {
    return STANDING;
  }

  const { attack } = action;
  const share = MathUtils.clamp(actionSeconds / warningSeconds(attack, enemy), 0, 1);

  if (ENEMIES[kind].explodes) {
    return swell(share, time);
  }

  const { motion } = ATTACKS[attack];
  const isStill = motion.kind === "still";
  const isRunning = motion.kind === "charge";

  return {
    ...STANDING,
    stretch: 1 - smoothstep(share, 0, 0.8) * crouchOf(kind, motion),
    tilt: (isRunning ? -0.4 : -0.22) * smoothstep(share, 0, 0.7),
    sway: Math.sin(time * 50) * 0.025 * share,
    // It scratches the ground with one foot before it runs.
    steps: isRunning ? Math.sin(share * Math.PI * 5) * 0.5 : 0,
    fists: smoothstep(share, 0, 0.6) * (isStill ? 0.75 : 1),
    fling: isStill ? -smoothstep(share, 0, 0.7) * (SPITS.has(attack) ? 0.3 : 1) : 0,
    lead: leadOf(attack, 0),
    bow: isStill ? -0.18 * smoothstep(share, 0, 0.7) : 0.2 * share,
    voice: smoothstep(share, 0.5, 1) * 0.5,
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
    voice: 0.6,
    bow: MathUtils.lerp(-0.2, 0.3, share),
  };
}

/** Goes away head first, comes back head first, and gets up while it turns to the front again. */
function slideOnBelly(seconds: number): Stance {
  const { startsAt, endsAt } = BELLY_TURN;
  const { seconds: all } = ATTACKS.mudSlide;
  const isUp = smoothstep(seconds, all - STANDS_UP_SECONDS, all);

  return {
    ...STANDING,
    flip: smoothstep(seconds, 0, 0.15) * ON_ITS_BELLY * (1 - isUp),
    turn: (smoothstep(seconds, startsAt, endsAt) + isUp) * Math.PI,
    fists: 1 - isUp,
    fling: 0.6 * (1 - isUp),
  };
}

/** Leans back over its heels, with the feet still, until the body stops. */
function brake(): Stance {
  return { ...STANDING, stretch: 0.92, tilt: -0.25, steps: 0.7, fists: 0.5 };
}

function charge(attack: AttackKind, seconds: number, motion: Motion): Stance {
  const all = motion.kind === "charge" ? motion.seconds : 1;
  const share = MathUtils.clamp(seconds / all, 0, 1);

  const turns = ROLLS[attack];

  if (turns !== undefined) {
    return {
      ...STANDING,
      flip: smoothstep(share, 0, 1) * turns * Math.PI * 2,
      // The arms and the legs go in for the roll, and out again at its end.
      limbs: 1 - 0.4 * smoothstep(share, 0, 0.15) * (1 - smoothstep(share, 0.85, 1)),
    };
  }

  if (attack === "mudSlide") {
    return slideOnBelly(seconds);
  }

  if (share === 1) {
    return brake();
  }

  return {
    ...STANDING,
    stretch: 1.06,
    tilt: 0.4, // more than this, and the camera sees only a cape
    steps: Math.sin(seconds * RUN_BEAT),
    fists: 0.5,
    fling: 0.7,
  };
}

/** Between two blows of an attack: how close the next one is, and how fresh the last one. */
function beatOf(seconds: number, landings: readonly number[]) {
  const next = landings.find((landsAt) => landsAt > seconds);
  const last = landings.findLast((landsAt) => landsAt <= seconds);

  return {
    isRaised: next !== undefined,
    after: last === undefined ? 0 : Math.exp(-(seconds - last) * 6),
    coming: 1 - MathUtils.clamp(((next ?? Infinity) - seconds) / SWING_SECONDS, 0, 1),
    blow: landings.indexOf(next ?? last ?? 0),
  };
}

/** The arms go down with each blow, and up again before the next one. */
function strike(attack: AttackKind, seconds: number, landings: readonly number[]): Stance {
  const { isRaised, after, coming, blow } = beatOf(seconds, landings);
  const force = Math.max(coming, after);
  const raised = isRaised ? MathUtils.lerp(-1, 1, after) : after;
  const isSpitting = SPITS.has(attack);
  const turned = smoothstep(seconds / (landings.at(-1) ?? 1), 0, 1);

  return {
    ...STANDING,
    stretch: 1 + coming * 0.12 - after * 0.12,
    turn: turned * (SPINS[attack] ?? 0) * Math.PI * 2,
    tilt: 0.3 * force,
    fists: isRaised ? 0.75 : 0.75 * after,
    fling: MathUtils.lerp(raised, 1, coming) * (isSpitting ? 0.3 : 1),
    lead: leadOf(attack, blow),
    bow: force * 0.3 - Number(isRaised) * 0.18 * (1 - force),
    voice: isSpitting ? force : 0.5 * force,
  };
}

/**
 * One arm goes down and stays on the floor while the blow runs under it. In a sweep, it goes from a
 * side of the floor to the other one, with the body behind it.
 */
function pressFloor(seconds: number, landings: readonly number[], turn: number): Stance {
  const first = Math.max(landings[0] ?? 0, PRESS_SECONDS);
  const last = Math.max(landings.at(-1) ?? 0, first + PRESS_SECONDS);
  const isDown = smoothstep(seconds, 0, first);
  const isOver = smoothstep(seconds, last, last + PRESS_SECONDS);
  const share = MathUtils.clamp(MathUtils.inverseLerp(first, last, seconds), 0, 1);

  return {
    ...STANDING,
    turn: MathUtils.lerp(isDown, -1, share) * turn * (1 - isOver),
    lead: turn < 0 ? -1 : 1,
    fling: MathUtils.lerp(-1, 1, isDown) * (1 - isOver),
    fists: MathUtils.lerp(0.75, 0, isOver),
    bow: MathUtils.lerp(-0.18, 0.35, isDown) * (1 - isOver),
    voice: 0.6 * (1 - isOver),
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

      if (attack === "wildRush") {
        return pressFloor(actionSeconds, landings, 0);
      }

      if (attack === "wildSweep") {
        const isFromLeft = headingTo(action.from, action.target) < 0;

        return pressFloor(actionSeconds, landings, isFromLeft ? SWEEP_TURN : -SWEEP_TURN);
      }

      return strike(attack, actionSeconds, landings);
    }
  }
}
