import {
  dyingSecondsOf,
  ENEMIES,
  type Enemy,
  ENEMY_LIFE,
  type EnemyAction,
  smoothstep,
} from "@nelcota/game";
import { MathUtils } from "three";

import { attackStance, SWOLLEN, warnStance } from "./attacks/attack-stance";
import {
  catchBreath,
  fallDefeated,
  guard,
  lieBellyUp,
  riseFromTheWall,
  slump,
  walkAsBoss,
} from "./boss-stance";
import { isBoss } from "./enemy-looks";
import {
  hill,
  jelly,
  mixStances,
  type Stance,
  STANDING,
  STANDING_STILL,
  type Walked,
} from "./pose";

/** An enemy of the match, at the moment of the picture. */
export type ShownEnemy = Enemy & {
  /** Seconds since its action started. */
  actionSeconds: number;
};

const FRUIT_SIZE = 0.42;
const SWOLLEN_SIZE = 0.6;
const FALLING_SIZE = 0.47;
const HOP_METERS = 1.05;

/** A fruit never hangs perfectly straight. */
const HANGING_FLIP = Math.PI - 0.3;

/** Moments of the awakening, as shares of its time. */
const SQUASH_END = 0.16;
const HOP_END = 0.46;

/** In radians of the walk. A bomb has shorter legs, or more hurry. */
const STRIDES_PER_METER = { common: 2.9, bomb: 3.4 } as const;

/** A bomb is gone in an instant. */
const BLOWN_SECONDS = 0.12;

/** The last blow throws a common one over its back. */
const KNOCKED_METERS = 0.9;
const KNOCKED_TURN = Math.PI * 1.4;

const STEADIES_PER_SECOND = 5;

const FRUIT: Stance = { ...STANDING, size: FRUIT_SIZE, flip: HANGING_FLIP, limbs: 0 };

/** Goes past the end and comes back, like something that pops out. */
function pop(share: number, start: number, end: number): number {
  const amount = MathUtils.clamp((share - start) / (end - start), 0, 1);

  return amount === 0 ? 0 : 1 - Math.cos(amount * Math.PI * 2.5) * (1 - amount) ** 2.3;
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

function stride(enemy: ShownEnemy, meters: number): Stance {
  if (isBoss(enemy.kind)) {
    return walkAsBoss(enemy.kind, meters);
  }

  const { explodes } = ENEMIES[enemy.kind];
  const pace = explodes ? STRIDES_PER_METER.bomb : STRIDES_PER_METER.common;
  const beat = meters * pace + rhythmOf(enemy);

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

/** Looks around where it stands, and moves the legs only as much as the ground passes. */
function walk(enemy: ShownEnemy, time: number, { meters, share }: Walked): Stance {
  return mixStances(guard(rhythmOf(enemy), time), stride(enemy, meters), share);
}

/** The landing goes through the whole body, like a jelly. */
function rest({ kind, actionSeconds }: ShownEnemy, time: number): Stance {
  if (isBoss(kind)) {
    return catchBreath(actionSeconds, time);
  }

  const isHeavy = kind !== "greenNut"; // it only threw something, and never left the ground

  return {
    ...STANDING,
    stretch: jelly(actionSeconds, isHeavy ? 0.3 : 0.12) + Math.sin(time * 5) * 0.02,
    fists: 0.1,
  };
}

function die({ kind, actionSeconds }: ShownEnemy): Stance {
  if (ENEMIES[kind].explodes) {
    const left = 1 - MathUtils.clamp(actionSeconds / BLOWN_SECONDS, 0, 1);

    return { ...STANDING, size: (1 + SWOLLEN) * left, fists: 1 };
  }

  const share = MathUtils.clamp(actionSeconds / dyingSecondsOf(kind), 0, 1);

  if (isBoss(kind)) {
    return fallDefeated(kind, share);
  }

  return {
    ...STANDING,
    lift: hill(share, 0, 1.2) * KNOCKED_METERS,
    size: 1 - share ** 3,
    stretch: 1.1,
    flip: -share * KNOCKED_TURN,
    steps: 1,
    fists: 0.9,
  };
}

/** The blow bends it back, and it wobbles until it finds its feet. */
function stagger({ actionSeconds }: ShownEnemy): Stance {
  const left = Math.exp(-actionSeconds * STEADIES_PER_SECOND);

  return {
    ...STANDING,
    lift: 0.08 * left,
    stretch: 1 - 0.1 * left,
    tilt: -0.5 * left,
    sway: Math.sin(actionSeconds * 22) * 0.2 * left,
    steps: 0.8 * left,
    fists: 0.7 * left,
  };
}

/** The world turns around it. The two waves never meet, so it always looks about to fall. */
function reel(enemy: ShownEnemy, time: number): Stance {
  const pace = time * 9 + rhythmOf(enemy);

  return {
    ...STANDING,
    stretch: 0.95,
    tilt: Math.cos(pace * 0.7) * 0.16,
    sway: Math.sin(pace) * 0.24,
    steps: Math.sin(pace * 1.3) * 0.4,
    fists: 0.25,
  };
}

function struggle(enemy: ShownEnemy, time: number): Stance {
  const effort = Math.sin(time * 17 + rhythmOf(enemy));

  return { ...STANDING, stretch: 1.1, sway: effort * 0.35, steps: effort, fists: 0.9 };
}

/** Who appears already inside the ice. The others stay as they were. */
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
    sway: Math.sin(time * 58) * 0.03 * rage,
    fists: rage,
    voice: rage,
    bow: -0.25 * rage,
  };
}

/** Its great moment took all that it had: the muddy one even falls over. */
function tire({ kind, action, actionSeconds }: ShownEnemy, time: number): Stance {
  return kind === "mudCashew" && action.kind === "tired"
    ? lieBellyUp(kind, { lying: actionSeconds, seconds: action.seconds }, time)
    : slump(actionSeconds, time);
}

type Show = (enemy: ShownEnemy, time: number, walked: Walked) => Stance;

const STANCES: Record<EnemyAction["kind"], Show> = {
  hanging: hang,
  falling: fall,
  waking: wake,
  rising: ({ actionSeconds }, time) => riseFromTheWall(actionSeconds, time),
  calm: walk, // it may be on its way home
  chase: walk,
  windup: warnStance,
  attack: attackStance,
  rest,
  hurt: stagger,
  lifted: struggle,
  frozen: freeze,
  dizzy: reel,
  tired: tire,
  roar,
  dying: die,
  gone: () => ({ ...STANDING, size: 0 }),
};

/** The body of an enemy at a moment. The time only gives the pace of what repeats. */
export function stanceOf(enemy: ShownEnemy, time: number, walked = STANDING_STILL): Stance {
  return STANCES[enemy.action.kind](enemy, time, walked);
}
