import type { Seal } from "../combat/eclipse/moon-seal";
import type { Foe } from "../combat/foe";
import type { GroundPoint } from "../geometry/shapes";
import type { Phase } from "../phase";
import { stepsIn, type Underway } from "../time";
import type { Aim } from "./attacks/attack";
import { type AttackKind, ATTACKS } from "./attacks/attacks";
import { isInShape, type Shape } from "./attacks/shape";
import { ENEMIES, type EnemyKind, outburstOf } from "./traits";

interface PhaseStrength {
  /** It grows less than the one of a fruit, because a fight with a boss lasts about as long in any phase. */
  readonly bossHealth: number;
  readonly fruitHealth: number;
  readonly damage: number;
  readonly speed: number;
}

/** How many times the numbers of its traits an enemy has in each phase. */
const STRENGTH = {
  1: { bossHealth: 1, fruitHealth: 1, damage: 1, speed: 1 },
  2: { bossHealth: 1.05, fruitHealth: 1.4, damage: 1.2, speed: 1.08 },
  3: { bossHealth: 1.15, fruitHealth: 1.75, damage: 1.4, speed: 1.15 },
  // No faster than this: who sprints always gets away.
  4: { bossHealth: 1.3, fruitHealth: 2, damage: 1.5, speed: 1.15 },
  5: { bossHealth: 1.35, fruitHealth: 2.3, damage: 1.6, speed: 1.15 },
  6: { bossHealth: 2.5, fruitHealth: 2.5, damage: 1.6, speed: 1.15 },
} as const satisfies Record<Phase, PhaseStrength>;

/** How many people an enemy faces, which makes it stronger. */
export type PartySize = 1 | 2 | 3 | 4;

interface Toughness {
  /** Everybody hits a boss together, so the fight lasts about as long with any group. */
  readonly bossHealth: number;
  /** The giant in the wall, who keeps his own measure. */
  readonly rootedHealth: number;
  /** Who is in a group still meets many cashews alone. */
  readonly fruitHealth: number;
  readonly bossDamage: number;
  readonly fruitDamage: number;
}

/** How many times the usual numbers of an enemy it has against so many people. */
const TOUGHNESS: Record<PartySize, Toughness> = {
  // Every blow of the boss comes after who is alone, and no friend lifts them.
  1: { bossHealth: 1, rootedHealth: 1, fruitHealth: 1, bossDamage: 0.8, fruitDamage: 1 },
  2: { bossHealth: 1.9, rootedHealth: 1.6, fruitHealth: 1.25, bossDamage: 1.05, fruitDamage: 1.05 },
  3: { bossHealth: 2.8, rootedHealth: 2.2, fruitHealth: 1.5, bossDamage: 1.1, fruitDamage: 1.1 },
  4: { bossHealth: 3.7, rootedHealth: 2.8, fruitHealth: 1.75, bossDamage: 1.15, fruitDamage: 1.15 },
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
  /** The giant takes longer to become as small as a seed. */
  rootedDying: 2.6,
  /** A mini boss gets angry, and leaves itself open while it roars. */
  roaring: 1.1,
  /** The last enemy of all opens his eyes in the dark, and his arms leave the wall. */
  rising: 6.5,
} as const;

/** Only fruit present at the start of a phase shares this action. Regrowth has its own clock. */
export const RIPE = Object.freeze({ kind: "hanging", steps: stepsIn(ENEMY_LIFE.growing) } as const);

/** With half of its health, a mini boss warns and rests for this share of the time. */
const ANGRY_WARNING = 0.75;
const ANGRY_REST = 0.75;

/** How many attacks a boss does before it rests, and how many more when it is angry. */
const ATTACKS_IN_A_ROW = { 1: 2, 2: 2, 3: 3, 4: 3, 5: 3, 6: 3 } as const satisfies Record<
  Phase,
  number
>;
const ANGRY_ATTACKS_MORE = 1;

/** Who is cold walks with this share of its speed, and rests for this many times longer. */
const CHILLED_PACE = 0.5;
const CHILLED_REST = 1.5;

/** Inside the circle of the moons. The cold is slower, and they do not add up. */
const SLOWED_PACE = 0.7;

/** In the middle of an ocean of sheets. */
const SUNK_PACE = 0.3;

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
  /** Spent everything in its great moment. It breathes for this long, and every blow hurts more. */
  | (Underway & { readonly kind: "tired"; readonly seconds: number })
  /** Wakes up in front of everybody. Nobody hurts it yet, and it hurts nobody. */
  | (Underway & { readonly kind: "rising" })
  | (Underway & { readonly kind: "dying" })
  /** Defeated, until a new fruit grows in its place. */
  | (Underway & { readonly kind: "gone" });

/** The fight against the one of the wall has three, and each one has its own attacks. */
export type BossPart = 1 | 2 | 3;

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
  /** Steps until its next great moment. Null before the first one, which nobody can prevent. */
  readonly outburstWait: number | null;
  /** Where its fight is now. Who does not fight in parts is always in the first one. */
  readonly part: BossPart;
  /** Steps in which the cold still makes it slow. */
  readonly chillSteps: number;
  /** Steps in which the moons still hold its feet. */
  readonly slowSteps: number;
  /** The same, while they sink in sheets of paper. */
  readonly sunkSteps: number;
  readonly seal: Seal | null;
  /** Steps in which its wound still hurts. */
  readonly bleedSteps: number;
  /** Who opened the wound, or null when there is none. */
  readonly woundedBy: string | null;
  /** Steps in which the black fire still hurts. */
  readonly burnSteps: number;
  /** Who lit it, or null when there is none. */
  readonly burntBy: string | null;
  /** Steps in which the fire of a bonfire mage still hurts. */
  readonly blazeSteps: number;
  /** Who lit that one, or null when there is none. */
  readonly blazeBy: string | null;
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
  /** It flew there from the hands of the enemy. */
  readonly isThrown: boolean;
}

type Born = Pick<Enemy, "kind" | "phase">;
type Strength = Born & Pick<Enemy, "party">;

export function fullHealthOf({ kind, phase, party }: Strength): number {
  const { health, isBoss, isRooted } = ENEMIES[kind];
  const { bossHealth, rootedHealth, fruitHealth } = TOUGHNESS[party];

  if (!isBoss) {
    return Math.round(health * STRENGTH[phase].fruitHealth * fruitHealth);
  }

  return Math.round(health * STRENGTH[phase].bossHealth * (isRooted ? rootedHealth : bossHealth));
}

export function damageOf({ kind, phase, party }: Strength): number {
  const { damage, isBoss } = ENEMIES[kind];
  const { bossDamage, fruitDamage } = TOUGHNESS[party];

  return Math.round(damage * STRENGTH[phase].damage * (isBoss ? bossDamage : fruitDamage));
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

/** How long the first marks of an attack warn before it leaves. The anger does not hurry a great moment. */
export function warningSeconds(
  attack: AttackKind,
  { kind, phase, isAngry }: Pick<Enemy, "kind" | "phase" | "isAngry">,
): number {
  const isHurried = isAngry && outburstOf(kind)?.attacks.includes(attack) !== true;
  const later = phase === 1 ? 1 : ENEMIES[kind].laterWarning;

  return ATTACKS[attack].windupSeconds * (isHurried ? ANGRY_WARNING : 1) * later;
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

export function dyingSecondsOf(kind: EnemyKind): number {
  const { isBoss, isRooted } = ENEMIES[kind];

  if (isRooted) {
    return ENEMY_LIFE.rootedDying;
  }

  return isBoss ? ENEMY_LIFE.bossDying : ENEMY_LIFE.dying;
}

/** What holds the feet of somebody. */
type Held = Pick<Enemy, "chillSteps" | "slowSteps" | "sunkSteps">;

/** The share of its speed that is left. */
function paceOf({ chillSteps, slowSteps, sunkSteps }: Held): number {
  if (sunkSteps > 0) {
    return SUNK_PACE;
  }

  if (chillSteps > 0) {
    return CHILLED_PACE;
  }

  return slowSteps > 0 ? SLOWED_PACE : 1;
}

/** Meters per second that it walks now. */
export function speedOf(enemy: Pick<Enemy, "kind" | "phase"> & Held): number {
  const { kind, phase } = enemy;

  return ENEMIES[kind].speed * STRENGTH[phase].speed * paceOf(enemy);
}

/** What an enemy does from the first mark on the ground to the last blow. */
type AttackAction = Extract<EnemyAction, { kind: "windup" | "attack" }>;

export function isMarked(action: EnemyAction): action is AttackAction {
  return action.kind === "windup" || action.kind === "attack";
}

/** Until the attack of an enemy hits who stands there. Infinity when it is not going to. */
export function stepsUntilBlast(enemy: Enemy, body: GroundPoint): number {
  const { action } = enemy;

  if (!isMarked(action)) {
    return Infinity;
  }

  const { kind, attack, steps } = action;
  const before = kind === "windup" ? stepsIn(warningSeconds(attack, enemy)) : 0;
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
  tired: true,
  rising: false,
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
    | "outburstWait"
    | "part"
    | "chillSteps"
    | "slowSteps"
    | "sunkSteps"
    | "seal"
    | "bleedSteps"
    | "woundedBy"
    | "burnSteps"
    | "burntBy"
    | "blazeSteps"
    | "blazeBy"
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
    outburstWait: null,
    part: 1,
    chillSteps: 0,
    slowSteps: 0,
    sunkSteps: 0,
    seal: null,
    bleedSteps: 0,
    woundedBy: null,
    burnSteps: 0,
    burntBy: null,
    blazeSteps: 0,
    blazeBy: null,
    lastAttack: null,
    attacksDone: 0,
    action: { kind: height === 0 ? "calm" : "hanging", steps: 0 },
  };
}
