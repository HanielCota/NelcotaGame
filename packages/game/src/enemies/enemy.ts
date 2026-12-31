import type { Seal } from "../combat/eclipse/moon-seal";
import type { Foe } from "../combat/foe";
import type { GroundPoint } from "../geometry/shapes";
import type { Phase } from "../phase";
import { stepsIn, type Underway } from "../time";
import type { Aim } from "./attacks/attack";
import { type AttackKind, ATTACKS } from "./attacks/attacks";
import { isInShape, type Shape } from "./attacks/shape";

/**
 * The ripe one leaps over people. The green one, a maturi, stays far and throws nuts. The bomb runs
 * to somebody and blows up with them.
 */
type FruitKind = "cashew" | "greenNut" | "bombCashew";

/**
 * Each mini boss guards one place, awake, and has its own way to fight: the stone one breaks the
 * ground, the muddy one spreads mud, the golden one crosses the field in straight lines, and the
 * queen fights from far and leaves traps.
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
  /** Backs away from who is closer than this. */
  readonly comfort: number;
  readonly damage: number;
  readonly restSeconds: number;
  /** Everything it knows how to do. The next one is chosen by how far somebody is. */
  readonly attacks: readonly AttackKind[];
  /** After it is defeated, another one takes this long to come. */
  readonly returnSeconds: number;
  /** Its attack is its own end: it lands where it stands, and nobody gets coins for it. */
  readonly explodes: boolean;
  /** Stands still under the blows and the wind, and gets angry with half of its health. */
  readonly isBoss: boolean;
}

/** What the fruits of the trees have in common. */
const FRUIT = {
  explodes: false,
  returnSeconds: 45,
  isBoss: false,
} as const;

const BOSS = { comfort: 0, explodes: false, isBoss: true } as const;

/** What the mini bosses have in common. The short sight lets a group choose when to fight. */
const MINI_BOSS = { ...BOSS, sight: 8, returnSeconds: 180 } as const;

export const ENEMIES = {
  cashew: {
    ...FRUIT,
    health: 85,
    radius: 0.5,
    speed: 3.7,
    sight: 9,
    comfort: 0,
    damage: 21,
    restSeconds: 0.8,
    attacks: ["pounce"],
  },
  greenNut: {
    ...FRUIT,
    health: 55,
    radius: 0.42,
    speed: 3.1,
    sight: 12,
    comfort: 4,
    damage: 18,
    restSeconds: 1.1,
    attacks: ["toss"],
  },
  /** Almost as fast as a run, so who does not sprint, roll or cut it down in time gets the blast. */
  bombCashew: {
    ...FRUIT,
    explodes: true,
    health: 45,
    radius: 0.46,
    speed: 5,
    sight: 11,
    comfort: 0,
    damage: 34,
    restSeconds: 1,
    attacks: ["explosion"],
  },
  stoneCashew: {
    ...MINI_BOSS,
    health: 560,
    radius: 1.15,
    speed: 2.8,
    damage: 36,
    restSeconds: 1.4,
    attacks: ["quake", "boulder", "doubleFist", "cracks", "rockfall"],
  },
  mudCashew: {
    ...MINI_BOSS,
    health: 460,
    radius: 0.95,
    speed: 3.9,
    damage: 26,
    restSeconds: 1.5,
    attacks: ["bellyHops", "mudSlide", "mudSpit", "geysers", "mudSpin"],
  },
  goldCashew: {
    ...MINI_BOSS,
    health: 500,
    radius: 1,
    speed: 3.6,
    damage: 32,
    restSeconds: 1,
    attacks: ["meteor", "tripleDash", "coinFan", "goldenCross", "coinBoard"],
  },
  queenNut: {
    ...MINI_BOSS,
    health: 420,
    radius: 0.95,
    speed: 3.1,
    damage: 26,
    restSeconds: 1.3,
    attacks: ["royalShot", "landMines", "thornCage", "thornFan", "nutRain", "petalBurst"],
  },
  kingCashew: {
    ...BOSS,
    health: 1150,
    radius: 1.7,
    speed: 3.4,
    sight: 14,
    damage: 40,
    restSeconds: 1.4,
    returnSeconds: Infinity,
    attacks: [
      "royalQuake",
      "royalLeap",
      "royalRush",
      "crownRays",
      "royalMines",
      "royalFists",
      "cashewHail",
    ],
  },
} as const satisfies Record<EnemyKind, EnemyTraits>;

/** How many times the numbers above an enemy has in each phase. */
const STRENGTH = {
  1: { health: 1, damage: 1, speed: 1 },
  2: { health: 1.4, damage: 1.2, speed: 1.08 },
  3: { health: 1.75, damage: 1.4, speed: 1.15 },
} as const satisfies Record<Phase, { health: number; damage: number; speed: number }>;

/** How many people an enemy faces, which makes it stronger. */
export type PartySize = 1 | 2 | 3 | 4;

interface Toughness {
  /** Everybody hits a boss together, so it needs much more. */
  readonly bossHealth: number;
  /** Who is in a group still meets many cashews alone. */
  readonly fruitHealth: number;
  readonly damage: number;
}

/** How many times the usual numbers of an enemy it has against so many people. */
const TOUGHNESS: Record<PartySize, Toughness> = {
  1: { bossHealth: 1, fruitHealth: 1, damage: 1 },
  2: { bossHealth: 1.6, fruitHealth: 1.25, damage: 1.05 },
  3: { bossHealth: 2.2, fruitHealth: 1.5, damage: 1.1 },
  4: { bossHealth: 2.8, fruitHealth: 1.75, damage: 1.15 },
};

/** The other moments of the life of an enemy, in seconds. */
export const ENEMY_LIFE = {
  /** The fruit opens again on its branch, before it can fall. */
  growing: 1.2,
  waking: 1.35,
  hurt: 0.3,
  dying: 0.5,
  /** A boss falls slowly, so everybody sees that it is over. */
  bossDying: 1.5,
  /** A mini boss gets angry, and leaves itself open while it roars. */
  roaring: 1.1,
} as const;

/** Only fruit present at the start of a phase shares this action. Regrowth has its own clock. */
export const RIPE = Object.freeze({ kind: "hanging", steps: stepsIn(ENEMY_LIFE.growing) } as const);

/** With half of its health, a mini boss warns and rests for this share of the time. */
const ANGRY_WARNING = 0.75;
const ANGRY_REST = 0.75;

/** How many attacks a boss does before it rests, and how many more when it is angry. */
const ATTACKS_IN_A_ROW = { 1: 2, 2: 2, 3: 3 } as const satisfies Record<Phase, number>;
const ANGRY_ATTACKS_MORE = 1;

/** Who is cold walks with this share of its speed, and rests for this many times longer. */
const CHILLED_PACE = 0.5;
const CHILLED_REST = 1.5;

/** Inside the circle of the moons. The cold is slower, and they do not add up. */
const SLOWED_PACE = 0.7;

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
  /** Gathers strength. `left` counts the times that the same attack comes again, without a rest. */
  | (Underway &
      Aim & { readonly kind: "windup"; readonly attack: AttackKind; readonly left: number })
  | (Underway &
      Aim & { readonly kind: "attack"; readonly attack: AttackKind; readonly left: number })
  | (Underway & { readonly kind: "rest" })
  | (Underway & { readonly kind: "hurt" })
  | (Underway & { readonly kind: "roar" })
  /** In the air by the force of the wind. `climb` is the speed upward. */
  | (Underway & { readonly kind: "lifted"; readonly climb: number })
  /** Inside the ice, where it does nothing for this long. In the air it falls first. */
  | (Underway & { readonly kind: "frozen"; readonly seconds: number })
  /** Sees stars and does nothing for this long. In the air it falls first. */
  | (Underway & { readonly kind: "dizzy"; readonly seconds: number })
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
  /** How many people are in the match now, which also makes it stronger. */
  readonly party: PartySize;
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
  /** Steps in which the moons still hold its feet. */
  readonly slowSteps: number;
  readonly seal: Seal | null;
  /** Steps in which its wound still hurts. */
  readonly bleedSteps: number;
  /** Who opened the wound, or null when there is none. */
  readonly woundedBy: string | null;
  /** What it did before, so a boss does not repeat itself. */
  readonly lastAttack: AttackKind | null;
  /** The repeats of an attack are part of it. */
  readonly attacksDone: number;
  readonly action: EnemyAction;
}

/** A blow that touches the ground, in the step when it does. */
export interface Blast {
  /** Null for a mine, which blows up by itself. */
  readonly attack: AttackKind | null;
  readonly shape: Shape;
  readonly damage: number;
}

type Born = Pick<Enemy, "kind" | "phase">;
type Strength = Born & Pick<Enemy, "party">;

export function fullHealthOf({ kind, phase, party }: Strength): number {
  const { bossHealth, fruitHealth } = TOUGHNESS[party];
  const { health, isBoss } = ENEMIES[kind];

  return Math.round(health * STRENGTH[phase].health * (isBoss ? bossHealth : fruitHealth));
}

export function damageOf({ kind, phase, party }: Strength): number {
  return Math.round(ENEMIES[kind].damage * STRENGTH[phase].damage * TOUGHNESS[party].damage);
}

/** An empty match counts as one person, and a bigger one as the biggest group. */
export function partySizeOf(people: number): PartySize {
  if (people <= 1) {
    return 1;
  }

  if (people === 2 || people === 3) {
    return people;
  }

  return 4;
}

/** The same enemy against more or fewer people. It keeps the share of the health that it had. */
export function faceParty(enemy: Enemy, party: PartySize): Enemy {
  if (enemy.party === party) {
    return enemy;
  }

  const [before, after] = [fullHealthOf(enemy), fullHealthOf({ ...enemy, party })];
  const health = enemy.health === before ? after : (enemy.health / before) * after;

  return { ...enemy, party, health };
}

/** How long the first marks of an attack warn before it leaves. */
export function warningSeconds(attack: AttackKind, isAngry: boolean): number {
  return ATTACKS[attack].windupSeconds * (isAngry ? ANGRY_WARNING : 1);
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

/** If the next attack starts a new row. Before it an enemy rests, which is the time to hit it. */
export function isRowOver({
  kind,
  phase,
  isAngry,
  attacksDone,
}: Pick<Enemy, "kind" | "phase" | "isAngry" | "attacksDone">): boolean {
  const row = ATTACKS_IN_A_ROW[phase] + (isAngry ? ANGRY_ATTACKS_MORE : 0);

  return !ENEMIES[kind].isBoss || attacksDone % row === 0;
}

/** A boss always aims at where somebody is going. The fruits learn it in the second phase. */
export function leadsAim({ kind, phase }: Born): boolean {
  return ENEMIES[kind].isBoss || phase > 1;
}

export function dyingSecondsOf(kind: EnemyKind): number {
  return ENEMIES[kind].isBoss ? ENEMY_LIFE.bossDying : ENEMY_LIFE.dying;
}

/** The share of its speed that is left. */
function paceOf({ chillSteps, slowSteps }: Pick<Enemy, "chillSteps" | "slowSteps">): number {
  if (chillSteps > 0) {
    return CHILLED_PACE;
  }

  return slowSteps > 0 ? SLOWED_PACE : 1;
}

/** Meters per second that it walks now. */
export function speedOf(enemy: Pick<Enemy, "kind" | "phase" | "chillSteps" | "slowSteps">): number {
  const { kind, phase } = enemy;

  return ENEMIES[kind].speed * STRENGTH[phase].speed * paceOf(enemy);
}

/** What an enemy does from the first mark on the ground to the last blow. */
type AttackAction = Extract<EnemyAction, { kind: "windup" | "attack" }>;

export function isMarked(action: EnemyAction): action is AttackAction {
  return action.kind === "windup" || action.kind === "attack";
}

/** Until the attack of an enemy hits who stands there. Infinity when it is not going to. */
export function stepsUntilBlast({ action, isAngry }: Enemy, body: GroundPoint): number {
  if (!isMarked(action)) {
    return Infinity;
  }

  const { kind, attack, steps } = action;
  const before = kind === "windup" ? stepsIn(warningSeconds(attack, isAngry)) : 0;
  const waits = ATTACKS[attack]
    .zones(action)
    .filter(({ shape }) => isInShape(shape, body))
    .map(({ landsAt }) => before + stepsIn(landsAt) - steps)
    .filter((left) => left >= 0);

  return Math.min(...waits);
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
  dizzy: true,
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
    | "party"
    | "x"
    | "z"
    | "height"
    | "health"
    | "push"
    | "isAngry"
    | "chillSteps"
    | "slowSteps"
    | "seal"
    | "bleedSteps"
    | "woundedBy"
    | "lastAttack"
    | "attacksDone"
    | "action"
    | "radius"
  > &
    Partial<Pick<Enemy, "party">>,
): Enemy {
  const { party = 1, perch } = enemy;
  const { x, z, height } = perch;

  return {
    ...enemy,
    party,
    x,
    z,
    height,
    radius: ENEMIES[enemy.kind].radius,
    health: fullHealthOf({ ...enemy, party }),
    push: { x: 0, z: 0 },
    isAngry: false,
    chillSteps: 0,
    slowSteps: 0,
    seal: null,
    bleedSteps: 0,
    woundedBy: null,
    lastAttack: null,
    attacksDone: 0,
    action: { kind: height === 0 ? "calm" : "hanging", steps: 0 },
  };
}
