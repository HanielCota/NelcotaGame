import {
  ENEMIES,
  type Enemy,
  ENEMY_LIFE,
  type EnemyAction,
  smoothstep,
  warningSeconds,
} from "@nelcota/game";
import { MathUtils } from "three";

/** An enemy of the match, at the moment of the picture. */
export type ShownEnemy = Enemy & {
  /** Seconds since its action started. */
  actionSeconds: number;
};

/** How the body of an enemy is in this instant. */
export interface Stance {
  /** Meters above the place that the match gives. */
  lift: number;
  /** Compared with the grown enemy. */
  size: number;
  /** More than 1 is tall and thin, and less is short and fat. */
  stretch: number;
  /** An angle: half a turn is upside down, as fruit hangs. */
  flip: number;
  /** Forward, in radians. */
  tilt: number;
  /** To the sides, in radians. */
  sway: number;
  /** From 0, hidden inside the fruit, to 1. */
  limbs: number;
  /** The legs, from -1 to 1: which one is ahead, and how much. */
  steps: number;
  /** From 0, with the arms down, to 1, with both fists up. */
  fists: number;
  /** The arms, from -1, behind the body, to 1, in front of it. */
  fling: number;
}

const FRUIT_SIZE = 0.42;
const SWOLLEN_SIZE = 0.6;
const FALLING_SIZE = 0.47;
const HOP_METERS = 1.05;

/** A fruit never hangs perfectly straight. */
const HANGING_FLIP = Math.PI - 0.3;

/** Moments of the awakening, as shares of its time. */
const SQUASH_END = 0.16;
const HOP_END = 0.46;

const STRIDES_PER_SECOND = 10; // in radians of the walk

/** A bomb runs with both fists up. */
const HURRY = 1.7;

/** It swells while its fuse burns, and is gone in an instant. */
const SWOLLEN = 0.35;
const BLOWN_SECONDS = 0.12;

const STANDING: Stance = {
  lift: 0,
  size: 1,
  stretch: 1,
  flip: 0,
  tilt: 0,
  sway: 0,
  limbs: 1,
  steps: 0,
  fists: 0,
  fling: 0,
};
const FRUIT: Stance = { ...STANDING, size: FRUIT_SIZE, flip: HANGING_FLIP, limbs: 0 };

/** Goes past the end and comes back, like something that pops out. */
function pop(share: number, start: number, end: number): number {
  const amount = MathUtils.clamp((share - start) / (end - start), 0, 1);

  return amount === 0 ? 0 : 1 - Math.cos(amount * Math.PI * 2.5) * (1 - amount) ** 2.3;
}

/** A hill from 0 to 1 and back, between two moments. */
function hill(share: number, start: number, end: number): number {
  return Math.sin(MathUtils.clamp((share - start) / (end - start), 0, 1) * Math.PI);
}

/** A number of its own, so two of them never move together. */
function rhythmOf({ home }: Enemy): number {
  return home.x * 1.7 + home.z * 2.3;
}

function hang(enemy: ShownEnemy, time: number): Stance {
  const rhythm = rhythmOf(enemy);
  // Now and then one of them moves on its own, and who looks at the tree knows.
  const twitch = Math.max(Math.sin(time * 0.9 + rhythm) - 0.93, 0) * 14;

  return {
    ...FRUIT,
    size: FRUIT_SIZE * smoothstep(enemy.actionSeconds, 0, ENEMY_LIFE.growing),
    flip: HANGING_FLIP + Math.sin(time * 1.6 + rhythm) * 0.05,
    sway: Math.sin(time * 46 + rhythm) * twitch * 0.12,
  };
}

function fall({ action, actionSeconds, height, perch }: ShownEnemy, time: number): Stance {
  const shakeSeconds = action.kind === "falling" ? action.shakeSeconds : 0;
  const shake = smoothstep(actionSeconds, 0, shakeSeconds);
  const fallen = 1 - height / perch.height;

  if (actionSeconds < shakeSeconds) {
    return {
      ...FRUIT,
      size: MathUtils.lerp(FRUIT_SIZE, FALLING_SIZE, shake),
      sway: Math.sin(time * 46) * shake * 0.3,
    };
  }

  return {
    ...FRUIT,
    size: FALLING_SIZE,
    stretch: 1 + 0.22 * smoothstep(fallen, 0, 0.7),
    flip: MathUtils.lerp(HANGING_FLIP, Math.PI, fallen),
  };
}

/** Lands on its head, jumps with a somersault, grows its limbs and gets angry. */
function wake({ actionSeconds }: ShownEnemy): Stance {
  const share = MathUtils.clamp(actionSeconds / ENEMY_LIFE.waking, 0, 1);
  const hop = MathUtils.clamp((share - SQUASH_END) / (HOP_END - SQUASH_END), 0, 1);
  const swollen = MathUtils.lerp(FALLING_SIZE, SWOLLEN_SIZE, smoothstep(share, 0, SQUASH_END));
  const rage = smoothstep(share, 0.76, 0.84) * (1 - smoothstep(share, 0.93, 1));

  return {
    ...STANDING,
    lift: Math.sin(hop * Math.PI) * HOP_METERS,
    size: MathUtils.lerp(swollen, 1, pop(share, HOP_END, 0.86)),
    stretch:
      1 -
      hill(share, 0, SQUASH_END) * 0.45 -
      hill(share, HOP_END, HOP_END + 0.12) * 0.32 +
      Math.sin(hop * Math.PI) * 0.16,
    flip: Math.PI * (1 - smoothstep(hop, 0, 1)),
    sway: Math.sin(actionSeconds * 58) * 0.07 * rage,
    limbs: pop(share, 0.5, 0.78),
    fists: rage,
  };
}

function walk(enemy: ShownEnemy, time: number): Stance {
  const { explodes } = ENEMIES[enemy.kind];
  const beat = time * STRIDES_PER_SECOND * (explodes ? HURRY : 1) + rhythmOf(enemy);

  return {
    ...STANDING,
    lift: Math.abs(Math.sin(beat)) * 0.14,
    stretch: 1 + Math.sin(beat * 2) * 0.05,
    tilt: explodes ? 0.3 : 0.12,
    sway: Math.sin(beat) * 0.07,
    steps: Math.sin(beat),
    fists: explodes ? 0.9 : 0.12,
  };
}

/** Swells and shakes harder and harder. */
function swell(enemy: ShownEnemy, time: number): Stance {
  const share = MathUtils.clamp(enemy.actionSeconds / warningSeconds(enemy), 0, 1);

  return {
    ...STANDING,
    size: 1 + share * SWOLLEN,
    stretch: 1 + Math.sin(time * 34) * 0.05 * share,
    sway: Math.sin(time * 62) * 0.09 * share,
    fists: 1,
  };
}

/** Gathers strength: who leaps goes down, and who throws takes the arms back. */
function warn(enemy: ShownEnemy, time: number): Stance {
  const { leapMeters, explodes } = ENEMIES[enemy.kind];

  if (explodes) {
    return swell(enemy, time);
  }

  const share = MathUtils.clamp(enemy.actionSeconds / warningSeconds(enemy), 0, 1);
  const isLeaping = leapMeters > 0;

  return {
    ...STANDING,
    stretch: 1 - smoothstep(share, 0, 0.8) * (isLeaping ? 0.34 : 0.14),
    tilt: -0.22 * share,
    sway: Math.sin(time * 50) * 0.025 * share,
    fists: smoothstep(share, 0, 0.6) * (isLeaping ? 1 : 0.75),
    fling: isLeaping ? 0 : -smoothstep(share, 0, 0.7),
  };
}

function attack({ kind, actionSeconds }: ShownEnemy): Stance {
  const { flightSeconds, leapMeters, explodes } = ENEMIES[kind];
  const share = MathUtils.clamp(actionSeconds / flightSeconds, 0, 1);

  if (explodes) {
    return { ...STANDING, size: 1 + SWOLLEN, fists: 1 };
  }

  if (leapMeters > 0) {
    return {
      ...STANDING,
      stretch: MathUtils.lerp(1.2, 1.08, share),
      tilt: MathUtils.lerp(-0.25, 0.45, share),
      steps: 0.6,
      fists: 1,
    };
  }

  return {
    ...STANDING,
    stretch: MathUtils.lerp(1.16, 1, share),
    tilt: 0.3 * (1 - share),
    steps: 0.5 * (1 - share),
    fists: 0.75 * (1 - share),
    fling: 1 - share,
  };
}

/** The landing goes through the whole body, like a jelly. */
function rest({ kind, actionSeconds }: ShownEnemy, time: number): Stance {
  const share = MathUtils.clamp(actionSeconds / ENEMIES[kind].restSeconds, 0, 1);
  const force = ENEMIES[kind].leapMeters > 0 ? 0.38 : 0.12;

  return {
    ...STANDING,
    stretch: 1 - Math.exp(-share * 7) * Math.cos(share * 24) * force + Math.sin(time * 5) * 0.02,
    fists: 0.1,
  };
}

function die({ kind, actionSeconds }: ShownEnemy): Stance {
  if (ENEMIES[kind].explodes) {
    const left = 1 - MathUtils.clamp(actionSeconds / BLOWN_SECONDS, 0, 1);

    return { ...STANDING, size: (1 + SWOLLEN) * left, fists: 1 };
  }

  const share = MathUtils.clamp(actionSeconds / ENEMY_LIFE.dying, 0, 1);

  return {
    ...STANDING,
    lift: share * 0.5,
    size: 1 - share ** 2,
    stretch: 1.1,
    tilt: -0.5,
    steps: 1,
    fists: 0.9,
  };
}

function struggle(enemy: ShownEnemy, time: number): Stance {
  const effort = Math.sin(time * 17 + rhythmOf(enemy));

  return { ...STANDING, stretch: 1.1, sway: effort * 0.35, steps: effort, fists: 0.9 };
}

/** The ice caught it in the middle of a step. */
function freeze(): Stance {
  return { ...STANDING, tilt: 0.14, steps: 0.5, fists: 0.45 };
}

/** Swells, shakes and raises both fists, so everybody sees that the fight has changed. */
function roar({ actionSeconds }: ShownEnemy, time: number): Stance {
  const share = MathUtils.clamp(actionSeconds / ENEMY_LIFE.roaring, 0, 1);
  const rage = hill(share, 0, 1);

  return {
    ...STANDING,
    size: 1 + rage * 0.14,
    stretch: 1 - hill(share, 0, 0.25) * 0.3 + rage * 0.12,
    tilt: -0.3 * rage,
    sway: Math.sin(time * 58) * 0.06 * rage,
    fists: rage,
  };
}

const STANCES: Record<EnemyAction["kind"], (enemy: ShownEnemy, time: number) => Stance> = {
  hanging: hang,
  falling: fall,
  waking: wake,
  calm: (enemy, time) => ({
    ...STANDING,
    stretch: 1 + Math.sin(time * 3 + rhythmOf(enemy)) * 0.03,
  }),
  chase: walk,
  windup: warn,
  attack,
  rest,
  hurt: () => ({ ...STANDING, lift: 0.08, stretch: 0.9, tilt: -0.4, steps: 0.8, fists: 0.7 }),
  lifted: struggle,
  frozen: freeze,
  roar,
  dying: die,
  gone: () => ({ ...STANDING, size: 0 }),
};

/** The body of an enemy at a moment. The time only gives the pace of what repeats. */
export function stanceOf(enemy: ShownEnemy, time: number): Stance {
  return STANCES[enemy.action.kind](enemy, time);
}
