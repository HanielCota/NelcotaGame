import type { Foe } from "../combat/foe";
import { clamp } from "../geometry/blend";
import { type GroundPoint, metersBetween, pointAhead } from "../geometry/shapes";
import type { Phase } from "../phase";
import { STEP_SECONDS, stepsIn, type Underway } from "../time";

/**
 * The ripe one leaps over people. The green one, a maturi, stays far and throws nuts. The bomb runs
 * to somebody and blows up with them.
 */
type FruitKind = "cashew" | "greenNut" | "bombCashew";

/**
 * Each mini boss guards one place, awake, and has its own way to fight: the stone one falls like a
 * rock, the muddy one leaps three times in a row, the golden one leaps from very far, and the queen
 * makes nuts rain.
 */
export type MiniBossKind = "stoneCashew" | "mudCashew" | "goldCashew" | "queenNut";

/** The king waits in his tree for the last fight of a match. */
export type BossKind = MiniBossKind | "kingCashew";

export type EnemyKind = FruitKind | BossKind;

export interface EnemyTraits {
  readonly health: number;
  readonly radius: number;
  /** Meters per second. */
  readonly speed: number;
  /** Notices people from here, in meters. */
  readonly sight: number;
  /** Attacks from here. */
  readonly range: number;
  /** Backs away from who is closer than this. */
  readonly comfort: number;
  /** The mark on the ground warns for this long before the attack leaves. */
  readonly windupSeconds: number;
  readonly flightSeconds: number;
  readonly blastRadius: number;
  readonly damage: number;
  readonly restSeconds: number;
  /** Goes with its own attack, this high. Who throws something stays on the ground. */
  readonly leapMeters: number;
  /** Attacks in a row, each with its own warning, before it rests. */
  readonly attacks: number;
  /** Nuts that fall around the target together with the one that falls on it. */
  readonly nutsAround: number;
  /** After it is defeated, another one takes this long to come. */
  readonly returnSeconds: number;
  /** Its attack is its own end: it lands where it stands, and nobody gets coins for it. */
  readonly explodes: boolean;
  /** Stands still under the blows and the wind, and gets angry with half of its health. */
  readonly isBoss: boolean;
}

/** What the fruits of the trees have in common. */
const FRUIT = {
  attacks: 1,
  nutsAround: 0,
  explodes: false,
  returnSeconds: 45,
  isBoss: false,
} as const;

const BOSS = { comfort: 0, nutsAround: 0, explodes: false, isBoss: true } as const;

/** What the mini bosses have in common. The short sight lets a group choose when to fight. */
const MINI_BOSS = { ...BOSS, sight: 8, attacks: 1, returnSeconds: 180 } as const;

export const ENEMIES = {
  cashew: {
    ...FRUIT,
    health: 75,
    radius: 0.5,
    speed: 3.4,
    sight: 9,
    range: 4.2,
    comfort: 0,
    windupSeconds: 0.55,
    flightSeconds: 0.45,
    blastRadius: 1.25,
    damage: 18,
    restSeconds: 1,
    leapMeters: 1.9,
  },
  greenNut: {
    ...FRUIT,
    health: 50,
    radius: 0.42,
    speed: 2.9,
    sight: 12,
    range: 8.5,
    comfort: 4,
    windupSeconds: 0.6,
    flightSeconds: 0.65,
    blastRadius: 1.1,
    damage: 15,
    restSeconds: 1.35,
    leapMeters: 0,
  },
  /** Almost as fast as a run, so who does not sprint, roll or cut it down in time gets the blast. */
  bombCashew: {
    ...FRUIT,
    explodes: true,
    health: 45,
    radius: 0.46,
    speed: 5,
    sight: 11,
    range: 1.7,
    comfort: 0,
    windupSeconds: 0.6,
    flightSeconds: 0.1,
    blastRadius: 2.3,
    damage: 30,
    restSeconds: 1,
    leapMeters: 0,
  },
  stoneCashew: {
    ...MINI_BOSS,
    health: 420,
    radius: 1.15,
    speed: 2.4,
    range: 6,
    windupSeconds: 0.95,
    flightSeconds: 0.6,
    blastRadius: 2.9,
    damage: 32,
    restSeconds: 1.5,
    leapMeters: 3,
  },
  mudCashew: {
    ...MINI_BOSS,
    health: 340,
    radius: 0.95,
    speed: 3.7,
    range: 5,
    windupSeconds: 0.55,
    flightSeconds: 0.42,
    blastRadius: 1.8,
    damage: 22,
    restSeconds: 1.8,
    leapMeters: 1.8,
    attacks: 3,
  },
  goldCashew: {
    ...MINI_BOSS,
    health: 380,
    radius: 1,
    speed: 3.3,
    range: 10,
    windupSeconds: 0.75,
    flightSeconds: 0.7,
    blastRadius: 2.3,
    damage: 28,
    restSeconds: 1,
    leapMeters: 4.2,
  },
  queenNut: {
    ...MINI_BOSS,
    health: 300,
    radius: 0.95,
    speed: 2.9,
    range: 10,
    windupSeconds: 0.8,
    flightSeconds: 0.85,
    blastRadius: 1.35,
    damage: 22,
    restSeconds: 1.4,
    leapMeters: 0,
    nutsAround: 5,
  },
  kingCashew: {
    ...BOSS,
    health: 900,
    radius: 1.7,
    speed: 3.2,
    sight: 14,
    range: 9,
    windupSeconds: 0.85,
    flightSeconds: 0.6,
    blastRadius: 3.2,
    damage: 36,
    restSeconds: 1.6,
    leapMeters: 3.6,
    attacks: 2,
    returnSeconds: Infinity,
  },
} as const satisfies Record<EnemyKind, EnemyTraits>;

/** How many times the numbers above an enemy has in each phase. */
const STRENGTH = {
  1: { health: 1, damage: 1, speed: 1 },
  2: { health: 1.35, damage: 1.15, speed: 1.08 },
  3: { health: 1.75, damage: 1.3, speed: 1.15 },
} as const satisfies Record<Phase, { health: number; damage: number; speed: number }>;

/** The other moments of the life of an enemy, in seconds. */
export const ENEMY_LIFE = {
  /** The fruit opens again on its branch, before it can fall. */
  growing: 1.2,
  waking: 1.35,
  hurt: 0.3,
  dying: 0.5,
  /** A mini boss gets angry, and leaves itself open while it roars. */
  roaring: 1.1,
} as const;

/** With half of its health, a mini boss warns and rests for this share of the time. */
const ANGRY_WARNING = 0.75;
const ANGRY_REST = 0.6;

/** Who is cold walks with this share of its speed, and rests for this many times longer. */
const CHILLED_PACE = 0.5;
const CHILLED_REST = 1.5;

/** From the target to each nut that falls around it: it leaves room to stand between them. */
const NUTS_AROUND_METERS = 3.6;

/** What an enemy is doing. Only one thing at a time. */
export type EnemyAction =
  /** Still a fruit on its branch. */
  | (Underway & { readonly kind: "hanging" })
  /** The branch shakes first, and then it falls. */
  | (Underway & { readonly kind: "falling"; readonly shakeSeconds: number })
  /** On the ground, turning from a fruit into an enemy. */
  | (Underway & { readonly kind: "waking" })
  | (Underway & { readonly kind: "calm" })
  | (Underway & { readonly kind: "chase" })
  /** `left` counts the attacks that come after this one, without a rest. */
  | (Underway & { readonly kind: "windup"; readonly target: GroundPoint; readonly left: number })
  | (Underway & {
      readonly kind: "attack";
      readonly from: GroundPoint;
      readonly target: GroundPoint;
      readonly left: number;
    })
  | (Underway & { readonly kind: "rest" })
  | (Underway & { readonly kind: "hurt" })
  | (Underway & { readonly kind: "roar" })
  /** In the air by the force of the wind. `climb` is the speed upward. */
  | (Underway & { readonly kind: "lifted"; readonly climb: number })
  /** Inside the ice, where it does nothing for this long. In the air it falls first. */
  | (Underway & { readonly kind: "frozen"; readonly seconds: number })
  | (Underway & { readonly kind: "dying" })
  /** Defeated, until a new fruit grows in its place. */
  | (Underway & { readonly kind: "gone" });

/** The place of a fruit in a tree. With no height, it is where a mini boss stands. */
export interface Perch extends GroundPoint {
  readonly height: number;
}

export interface Enemy extends Foe {
  readonly kind: EnemyKind;
  /** The one where it was born, which makes it stronger. */
  readonly phase: Phase;
  readonly perch: Perch;
  /** Where it falls, and where it comes back to when it gives up. */
  readonly home: GroundPoint;
  /** Meters above the ground. */
  readonly height: number;
  readonly heading: number;
  readonly health: number;
  /** Meters per second that a blow still gives it. */
  readonly push: GroundPoint;
  /** Only a mini boss gets angry, and it forgets that when it has all its health again. */
  readonly isAngry: boolean;
  /** Steps in which the cold still makes it slow. */
  readonly chillSteps: number;
  readonly action: EnemyAction;
}

/** Where the attack of an enemy touches the ground, in the step when it does. */
export interface Blast extends GroundPoint {
  readonly radius: number;
  readonly damage: number;
}

/** How much of this time is behind, from 0 to 1. */
export function shareOf({ steps }: Underway, seconds: number): number {
  return clamp((steps * STEP_SECONDS) / seconds, 0, 1);
}

type Born = Pick<Enemy, "kind" | "phase">;

export function fullHealthOf({ kind, phase }: Born): number {
  return Math.round(ENEMIES[kind].health * STRENGTH[phase].health);
}

export function damageOf({ kind, phase }: Born): number {
  return Math.round(ENEMIES[kind].damage * STRENGTH[phase].damage);
}

/** How long the mark on the ground warns before the attack of this one leaves. */
export function warningSeconds({ kind, isAngry }: Pick<Enemy, "kind" | "isAngry">): number {
  return ENEMIES[kind].windupSeconds * (isAngry ? ANGRY_WARNING : 1);
}

export function restSeconds({
  kind,
  isAngry,
  chillSteps,
}: Pick<Enemy, "kind" | "isAngry" | "chillSteps">): number {
  const anger = isAngry ? ANGRY_REST : 1;
  const cold = chillSteps > 0 ? CHILLED_REST : 1;

  return ENEMIES[kind].restSeconds * anger * cold;
}

/** Meters per second that it walks now. */
export function speedOf({
  kind,
  phase,
  chillSteps,
}: Pick<Enemy, "kind" | "phase" | "chillSteps">): number {
  return ENEMIES[kind].speed * STRENGTH[phase].speed * (chillSteps > 0 ? CHILLED_PACE : 1);
}

/** Every place that one attack of this kind touches: the target first, and then around it. */
export function landingsOf(kind: EnemyKind, target: GroundPoint): GroundPoint[] {
  const { nutsAround } = ENEMIES[kind];

  return [
    target,
    ...Array.from({ length: nutsAround }, (_, index) =>
      pointAhead(target, (index / nutsAround) * Math.PI * 2, NUTS_AROUND_METERS),
    ),
  ];
}

/** Until the attack of an enemy hits who stands there. Infinity when it is not going to. */
export function stepsUntilBlast(enemy: Enemy, body: GroundPoint): number {
  const { action, kind } = enemy;

  if (action.kind !== "windup" && action.kind !== "attack") {
    return Infinity;
  }

  const { flightSeconds, blastRadius } = ENEMIES[kind];
  const isInside = landingsOf(kind, action.target).some(
    (landing) => metersBetween(landing, body) <= blastRadius,
  );
  const warning = action.kind === "windup" ? stepsIn(warningSeconds(enemy)) : 0;

  return isInside ? warning + stepsIn(flightSeconds) - action.steps : Infinity;
}

/** If a blade can reach an enemy that is doing this: out of the tree and not defeated. */
const WITHIN_REACH: Record<EnemyAction["kind"], boolean> = {
  hanging: false,
  falling: false,
  waking: true,
  calm: true,
  chase: true,
  windup: true,
  attack: true,
  rest: true,
  hurt: true,
  roar: true,
  lifted: true,
  frozen: true,
  dying: false,
  gone: false,
};

export function isInReach({ action }: Pick<Enemy, "action">): boolean {
  return WITHIN_REACH[action.kind];
}

/** A dummy does nothing by itself, and an enemy always does something. */
export function isEnemy(foe: Foe): foe is Enemy {
  return "action" in foe;
}

export function isFrozen(foe: Foe): boolean {
  return isEnemy(foe) && foe.action.kind === "frozen";
}

/** A new fruit, which still has to grow. Who has no branch is born on its feet. */
export function hangEnemy(
  enemy: Omit<
    Enemy,
    "x" | "z" | "height" | "health" | "push" | "isAngry" | "chillSteps" | "action" | "radius"
  >,
): Enemy {
  const { x, z, height } = enemy.perch;

  return {
    ...enemy,
    x,
    z,
    height,
    radius: ENEMIES[enemy.kind].radius,
    health: fullHealthOf(enemy),
    push: { x: 0, z: 0 },
    isAngry: false,
    chillSteps: 0,
    action: { kind: height === 0 ? "calm" : "hanging", steps: 0 },
  };
}
