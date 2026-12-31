import { stepSeal } from "../../combat/eclipse/moon-seal";
import { pushFromFoes } from "../../combat/foe";
import { approach, clamp, lerp, turnTowards } from "../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { moveBody } from "../../movement/body";
import { STEP_SECONDS, stepsIn } from "../../time";
import type { Mend } from "../attacks/attack";
import { type AttackKind, ATTACKS, isWithin, poseIn } from "../attacks/attacks";
import { type Aimer, chooseAttack, type Prey, targetOf } from "../attacks/choose-attack";
import { middleOf } from "../attacks/shape";
import {
  type Blast,
  damageOf,
  dyingSecondsOf,
  type Enemy,
  ENEMY_LIFE,
  type EnemyAction,
  fullHealthOf,
  hangEnemy,
  isInReach,
  isMarked,
  isRowOver,
  type Perch,
  restSeconds,
  RIPE,
  speedOf,
  warningSeconds,
} from "../enemy";
import { chaseMetersOf, isHome, isInsideLeash } from "../leash";
import { ENEMIES } from "../traits";
import { findHurtFriend, findShelter, isCalled, sidestep, surround } from "./tactics";
import { feetOf, walkTo } from "./walk";

/** A cashew falls from its tree when somebody gets this close to where it lands. */
const DROP_METERS = 8.5;
const SHAKE_SECONDS = 0.6;

/** The fruits of the same tree do not fall all at once. */
const DROP_TURNS = 4;
const SECONDS_PER_DROP_TURN = 0.32;
const FALL_GRAVITY = 20;

/** The way back is slower than the fight. */
const HOME_PACE = 0.6;

/** Who gave up the fight gets this share of its health back per second. */
const RECOVERY_PER_SECOND = 0.15;

/** A new one never appears while somebody is looking. */
const REGROW_METERS = 20;

const AIM_PER_SECOND = 12;
const SHORTEST_AIM = 0.05;
const PUSH_BRAKE = 9;
const WEAKEST_PUSH = 0.05;

/** A mini boss gets angry when only this share of its health is left. */
const ANGRY_SHARE = 0.5;

/** How far ahead it looks for a way to back off. */
const RETREAT_METERS = 2;

/** After a rest, a boss walks for this long before an attack against who is farther than this. */
const STALK_SECONDS = 0.5;
const STALK_METERS = 3.5;

/** A boss runs after who is farther than this, this many times faster. A sprint still leaves it behind. */
const RUSH_METERS = 6;
const RUSH_PACE = 1.5;

/** One in this many attacks of a boss goes to who fights it from the farthest. */
const FAR_TURN = 3;

/** Pulls down who the wind lifted. */
const AIR_GRAVITY = 16;

/** Who fights from far walks to the side for this long between two throws, so it is hard to hit. */
const SIDESTEP_SECONDS = 0.6;

/** What is around an enemy in one step. */
export interface Around {
  /** Who it may go after: on their feet, and out of the ranch. */
  readonly preys: readonly Prey[];
  /** The other enemies on the ground, which do not share its place. */
  readonly others: readonly Enemy[];
  readonly canBossesHeal: boolean;
}

interface Outcome {
  readonly enemy: Enemy;
  /** Where its attack touched the ground in this step. */
  readonly blasts: readonly Blast[];
  /** Where it left something that blows up later. */
  readonly mines: readonly GroundPoint[];
  /** What it gives to the friends around it in this step. */
  readonly mend: Mend | null;
}

const NOTHING: Omit<Outcome, "enemy"> = { blasts: [], mines: [], mend: null };

type ActionOf<Kind extends EnemyAction["kind"]> = Extract<EnemyAction, { kind: Kind }>;

/** Everything but the attack, which is the only one that lands on somebody. */
type QuietAction = Exclude<EnemyAction, { kind: "attack" }>;

/** The moments in which it only waits for something to pass. */
type WaitingAction = Exclude<
  QuietAction,
  { kind: "hanging" | "falling" | "waking" | "calm" | "chase" | "windup" }
>;

function start(enemy: Enemy, action: EnemyAction): Enemy {
  return { ...enemy, action };
}

/** The closest person inside this distance, unless they are too far from its tree. */
function findPrey(enemy: Enemy, preys: readonly Prey[], meters: number): Prey | null {
  let nearest: Prey | null = null;
  let nearestMeters = meters;

  for (const prey of preys) {
    const away = metersBetween(enemy, prey);

    if (away < nearestMeters && isInsideLeash(enemy, prey)) {
      nearest = prey;
      nearestMeters = away;
    }
  }

  return nearest;
}

/** Who a boss goes after now, so a group cannot leave all the danger to who is closest to it. */
function pickPrey(enemy: Enemy, preys: readonly Prey[]): Prey | null {
  const { isBoss, attacks } = ENEMIES[enemy.kind];
  const nearest = findPrey(enemy, preys, chaseMetersOf(enemy));

  if (!isBoss || preys.length < 2 || enemy.attacksDone % FAR_TURN !== FAR_TURN - 1) {
    return nearest;
  }

  const inReach = preys
    .filter((prey) => isInsideLeash(enemy, prey))
    .filter((prey) => attacks.some((attack) => isWithin(attack, metersBetween(enemy, prey))))
    .toSorted((one, other) => metersBetween(enemy, other) - metersBetween(enemy, one));

  return inReach[0] ?? nearest;
}

function fallSeconds({ height }: Perch): number {
  return Math.sqrt((2 * height) / FALL_GRAVITY);
}

function hang(enemy: Enemy, preys: readonly Prey[]): Enemy {
  const { action, home, id } = enemy;
  const isGrown = action.steps >= stepsIn(ENEMY_LIFE.growing);

  if (!isGrown || !preys.some((prey) => metersBetween(home, prey) < DROP_METERS)) {
    return enemy;
  }

  // The last number of its name is its place in the tree.
  const turn = Number(id.at(-1)) % DROP_TURNS;

  return start(enemy, {
    kind: "falling",
    steps: 0,
    shakeSeconds: SHAKE_SECONDS + turn * SECONDS_PER_DROP_TURN,
  });
}

function fall(enemy: Enemy, action: ActionOf<"falling">, preys: readonly Prey[]): Enemy {
  const { perch, home } = enemy;
  const airborne = action.steps * STEP_SECONDS - action.shakeSeconds;
  const share = clamp(airborne / fallSeconds(perch), 0, 1);

  if (share < 1) {
    return {
      ...enemy,
      x: lerp(perch.x, home.x, share),
      z: lerp(perch.z, home.z, share),
      height: perch.height * (1 - share * share),
    };
  }

  const prey = findPrey(enemy, preys, chaseMetersOf(enemy));

  return {
    ...enemy,
    x: home.x,
    z: home.z,
    height: 0,
    heading: prey === null ? enemy.heading : headingTo(home, prey),
    action: { kind: "waking", steps: 0 },
  };
}

/** Forgets the fight, and wakes up again when somebody comes close. */
function calmDown(enemy: Enemy, { preys, others, canBossesHeal }: Around): Enemy {
  const { sight, isBoss } = ENEMIES[enemy.kind];
  const full = fullHealthOf(enemy);

  // A friend that already fights calls who is near it, even when they see nobody yet.
  const meters = isCalled(enemy, others) ? chaseMetersOf(enemy) : sight;

  if (findPrey(enemy, preys, meters) !== null) {
    return start(enemy, { kind: "chase", steps: 0 });
  }

  const recovery = isBoss && !canBossesHeal ? 0 : full * RECOVERY_PER_SECOND * STEP_SECONDS;
  const health = Math.min(enemy.health + recovery, full);
  const isAngry = enemy.isAngry && health < full;

  return {
    ...(isHome(enemy) ? enemy : walkTo(enemy, enemy.home, speedOf(enemy) * HOME_PACE)),
    health,
    isAngry,
  };
}

function aimerOf(enemy: Enemy): Aimer {
  return { x: enemy.x, z: enemy.z, feet: feetOf(enemy) };
}

/** Announces an attack against somebody. */
function announce(enemy: Enemy, attack: AttackKind, prey: Prey, left: number): Enemy {
  const { x, z } = enemy;

  return {
    ...enemy,
    lastAttack: attack,
    action: {
      kind: "windup",
      steps: 0,
      attack,
      from: { x, z },
      target: targetOf(attack, aimerOf(enemy), prey),
      left,
    },
  };
}

/** A boss that has just rested walks a little first, unless somebody is right in front of it. */
function isStalking(enemy: Enemy, gap: number): boolean {
  return (
    ENEMIES[enemy.kind].isBoss &&
    isRowOver(enemy) &&
    gap > STALK_METERS &&
    enemy.action.steps < stepsIn(STALK_SECONDS)
  );
}

/** Meters per second after somebody this far. */
function chaseSpeedOf(enemy: Enemy, gap: number): number {
  const isRushing = ENEMIES[enemy.kind].isBoss && gap > RUSH_METERS;

  return speedOf(enemy) * (isRushing ? RUSH_PACE : 1);
}

/** What one of a group does before it thinks about its own attack. Null when nobody needs it. */
function helpFriends(enemy: Enemy, others: readonly Enemy[]): Enemy | null {
  const hurt = findHurtFriend(enemy, others);

  if (hurt !== null) {
    return announce({ ...enemy, attacksDone: enemy.attacksDone + 1 }, "mend", hurt, 0);
  }

  const shelter = findShelter(enemy, others);

  return shelter === null ? null : walkTo(enemy, shelter, speedOf(enemy));
}

/** Away from who is too close. Null with its back against a wall, where it fights instead of pushing forever. */
function backOff(enemy: Enemy, prey: Prey): Enemy | null {
  const speed = speedOf(enemy);
  const back = walkTo(enemy, pointAhead(enemy, headingTo(prey, enemy), RETREAT_METERS), speed);

  return metersBetween(enemy, back) > speed * STEP_SECONDS * 0.5 ? back : null;
}

/** What a fruit does before it thinks about an attack: it helps, runs away or looks for a better place. */
function findBetterPlace(enemy: Enemy, prey: Prey, others: readonly Enemy[]): Enemy | null {
  const { comfort } = ENEMIES[enemy.kind];
  const helping = helpFriends(enemy, others);

  if (helping !== null || comfort === 0) {
    return helping;
  }

  const away = metersBetween(enemy, prey) < comfort ? backOff(enemy, prey) : null;
  const hasThrown = enemy.attacksDone > 0 && enemy.action.steps < stepsIn(SIDESTEP_SECONDS);

  return away ?? (hasThrown ? sidestep(enemy, prey) : null);
}

function chase(enemy: Enemy, { preys, others }: Around): Enemy {
  const { attacks, isBoss } = ENEMIES[enemy.kind];
  const prey = pickPrey(enemy, preys);

  if (prey === null) {
    return start(enemy, { kind: "calm", steps: 0 });
  }

  const placed = isBoss ? null : findBetterPlace(enemy, prey, others);

  if (placed !== null) {
    return placed;
  }

  const gap = metersBetween(enemy, prey);
  const attack = isStalking(enemy, gap)
    ? null
    : chooseAttack({ ...enemy, ...aimerOf(enemy), attacks }, prey, preys);

  if (attack !== null) {
    const counted = { ...enemy, attacksDone: enemy.attacksDone + 1 };

    return announce(counted, attack, prey, ATTACKS[attack].repeats - 1);
  }

  return walkTo(enemy, isBoss ? prey : surround(enemy, prey, others), chaseSpeedOf(enemy, gap));
}

function warn(enemy: Enemy, action: ActionOf<"windup">): Enemy {
  const { x, z, isAngry } = enemy;
  const { steps, attack } = action;
  // A light blow may still push a small one, and the marks around it go along.
  const from = { x, z };
  const target = ENEMIES[enemy.kind].explodes ? from : action.target;
  // Right over its target it has no side to turn to.
  const heading =
    metersBetween(enemy, target) < SHORTEST_AIM
      ? enemy.heading
      : turnTowards(
          enemy.heading,
          headingTo(enemy, target),
          approach(AIM_PER_SECOND, STEP_SECONDS),
        );
  const isLeaving = steps >= stepsIn(warningSeconds(attack, isAngry));

  return {
    ...enemy,
    heading,
    action: isLeaving
      ? { ...action, kind: "attack", steps: 0, from, target }
      : { ...action, from, target },
  };
}

/** After the last attack of a row the enemy rests, and before that it goes straight to the next one. */
function endAttack(enemy: Enemy): Enemy {
  return start(enemy, { kind: isRowOver(enemy) ? "rest" : "chase", steps: 0 });
}

/** The attack is over: it comes again at once if there is somebody to take it. */
function finishAttack(
  enemy: Enemy,
  { attack, left }: ActionOf<"attack">,
  preys: readonly Prey[],
): Enemy {
  if (ENEMIES[enemy.kind].explodes) {
    return { ...enemy, health: 0, action: { kind: "dying", steps: 0 } };
  }

  const prey = left > 0 ? findPrey(enemy, preys, ATTACKS[attack].farthest) : null;

  return prey === null ? endAttack(enemy) : announce(enemy, attack, prey, left - 1);
}

/** Moves the body with its attack, and finds what lands in this step. */
function attack(enemy: Enemy, action: ActionOf<"attack">, preys: readonly Prey[]): Outcome {
  const { seconds, zones, heals } = ATTACKS[action.attack];
  const damage = damageOf(enemy);
  const moved = { ...enemy, ...poseIn(action.attack, action, action.steps * STEP_SECONDS) };
  const landed = zones(action).filter(({ landsAt }) => stepsIn(landsAt) === action.steps);
  const isOver = action.steps >= stepsIn(seconds);

  return {
    enemy: isOver ? finishAttack({ ...moved, height: 0 }, action, preys) : moved,
    blasts: landed.map(({ shape, share, isThrown }) => ({
      attack: action.attack,
      shape,
      damage: Math.round(damage * share),
      isThrown,
    })),
    mines: landed.filter(({ isMine }) => isMine).map(({ shape }) => middleOf(shape)),
    mend: action.steps === 1 && heals !== undefined ? heals : null,
  };
}

function floatInWind(enemy: Enemy, action: ActionOf<"lifted">): Enemy {
  const climb = action.climb - AIR_GRAVITY * STEP_SECONDS;
  const height = Math.max(enemy.height + climb * STEP_SECONDS, 0);

  return {
    ...enemy,
    height,
    action: height === 0 && climb < 0 ? { kind: "rest", steps: 0 } : { ...action, climb },
  };
}

/** How high somebody is who has been falling like a stone since its action started. */
function heightAfterFall({ height, action }: Enemy): number {
  return Math.max(height - AIR_GRAVITY * action.steps * STEP_SECONDS ** 2, 0);
}

/** Falls like a stone when the blow caught it in the air, and comes back to itself only on the ground. */
function recover(enemy: Enemy, { seconds }: ActionOf<"frozen" | "dizzy">): Enemy {
  const height = heightAfterFall(enemy);

  return height === 0 ? pause({ ...enemy, height }, seconds) : { ...enemy, height };
}

/** Stands still for a while, and then goes back to the fight. */
function pause(enemy: Enemy, seconds: number): Enemy {
  return enemy.action.steps >= stepsIn(seconds) ? start(enemy, { kind: "chase", steps: 0 }) : enemy;
}

/** The last blow may find it in the middle of a leap. */
function die(enemy: Enemy): Enemy {
  return enemy.action.steps >= stepsIn(dyingSecondsOf(enemy.kind))
    ? start(enemy, { kind: "gone", steps: 0 })
    : { ...enemy, height: heightAfterFall(enemy) };
}

function regrow(enemy: Enemy, preys: readonly Prey[]): Enemy {
  const isWatched = preys.some((prey) => metersBetween(enemy.home, prey) < REGROW_METERS);

  return enemy.action.steps < stepsIn(ENEMIES[enemy.kind].returnSeconds) || isWatched
    ? enemy
    : { ...hangEnemy(enemy), heading: headingTo(enemy.home, enemy.perch) };
}

/** What it does by itself, without an attack that lands. */
function live(enemy: Enemy, action: QuietAction, around: Around): Enemy {
  const { preys } = around;

  switch (action.kind) {
    case "hanging":
      return hang(enemy, preys);
    case "falling":
      return fall(enemy, action, preys);
    case "waking":
      return pause(enemy, ENEMY_LIFE.waking);
    case "calm":
      return calmDown(enemy, around);
    case "chase":
      return chase(enemy, around);
    case "windup":
      return warn(enemy, action);
    default:
      return endure(enemy, action, preys);
  }
}

/** Without a default, so a new action that nobody handles is a type error. */
function endure(enemy: Enemy, action: WaitingAction, preys: readonly Prey[]): Enemy {
  switch (action.kind) {
    case "rest":
      return pause(enemy, restSeconds(enemy));
    case "hurt":
      return pause(enemy, ENEMY_LIFE.hurt);
    case "roar":
      return pause(enemy, ENEMY_LIFE.roaring);
    case "lifted":
      return floatInWind(enemy, action);
    case "frozen":
    case "dizzy":
      return recover(enemy, action);
    case "dying":
      return die(enemy);
    case "gone":
      return regrow(enemy, preys);
  }
}

/** Only with its feet on the ground. A leap that already left goes on to its end, and ice holds the roar too. */
function isGettingAngry(enemy: Enemy): boolean {
  const { kind, health, isAngry, action } = enemy;
  const isHalfDefeated = health > 0 && health <= fullHealthOf(enemy) * ANGRY_SHARE;

  const isHeld = action.kind === "attack" || action.kind === "frozen";

  return ENEMIES[kind].isBoss && !isAngry && isHalfDefeated && !isHeld;
}

function act(enemy: Enemy, around: Around): Outcome {
  if (isGettingAngry(enemy)) {
    const roaring = start(enemy, { kind: "roar", steps: 0 });

    return { enemy: { ...roaring, isAngry: true }, ...NOTHING };
  }

  return enemy.action.kind === "attack"
    ? attack(enemy, enemy.action, around.preys)
    : { enemy: live(enemy, enemy.action, around), ...NOTHING };
}

/** Slides from the last blow, and out of the bodies of the others. A boss that attacks moves for nobody. */
function slide(enemy: Enemy, others: readonly Enemy[]): Enemy {
  const { id, kind, push, radius, height, action } = enemy;
  const isRooted = ENEMIES[kind].isBoss && isMarked(action);
  const isPushed = Math.hypot(push.x, push.z) >= WEAKEST_PUSH;

  if (isRooted || !isInReach(enemy) || (height > 0 && !isPushed)) {
    return enemy;
  }

  const feet = feetOf(enemy);
  const { x, z } = isPushed
    ? moveBody(enemy, { x: push.x * STEP_SECONDS, z: push.z * STEP_SECONDS }, feet)
    : enemy;
  const slid = { id, x, z };
  const apart = height > 0 ? slid : moveBody(slid, pushFromFoes(slid, radius, others), feet);
  const left = isPushed ? 1 - approach(PUSH_BRAKE, STEP_SECONDS) : 0;

  return { ...enemy, x: apart.x, z: apart.z, push: { x: push.x * left, z: push.z * left } };
}

/** One step of 1/60 of a second of the life of an enemy. */
export function stepEnemy(before: Enemy, around: Around): Outcome {
  if (before.action === RIPE) {
    return { enemy: hang(before, around.preys), ...NOTHING };
  }

  const slid = slide(before, around.others);
  const chillSteps = Math.max(slid.chillSteps - 1, 0);
  const bleedSteps = Math.max(slid.bleedSteps - 1, 0);
  const burnSteps = Math.max(slid.burnSteps - 1, 0);
  const slowSteps = Math.max(slid.slowSteps - 1, 0);
  const weakSteps = Math.max(slid.weakSteps - 1, 0);
  const seal = stepSeal(slid.seal);
  const action = { ...slid.action, steps: slid.action.steps + 1 };

  const left = { chillSteps, bleedSteps, burnSteps, slowSteps, weakSteps, seal, action };

  return act({ ...slid, ...left }, around);
}
