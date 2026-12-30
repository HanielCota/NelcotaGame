import { pushFromFoes } from "../combat/foe";
import { approach, clamp, lerp, turnTowards } from "../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../movement/body";
import { STEP_SECONDS, stepsIn } from "../time";
import {
  type Blast,
  damageOf,
  ENEMIES,
  type Enemy,
  ENEMY_LIFE,
  type EnemyAction,
  fullHealthOf,
  hangEnemy,
  isInReach,
  landingsOf,
  type Perch,
  restSeconds,
  shareOf,
  speedOf,
  warningSeconds,
} from "./enemy";
import { chaseMetersOf, isHome, isInsideLeash } from "./leash";
import { headingAround } from "./way-around";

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

const TURN_PER_SECOND = 8;
const AIM_PER_SECOND = 12;
const SHORTEST_AIM = 0.05;
const PUSH_BRAKE = 9;
const WEAKEST_PUSH = 0.05;

/** The belly may lean over a wall. The feet of a mini boss need more room than a person. */
const FEET_SHARE = 0.7;

/** A mini boss gets angry when only this share of its health is left. */
const ANGRY_SHARE = 0.5;

/** How far ahead it looks for a way to back off. */
const RETREAT_METERS = 2;

/** Pulls down who the wind lifted. */
const AIR_GRAVITY = 16;

/** What is around an enemy in one step. */
export interface Around {
  /** Who it may go after: on their feet, and out of the ranch. */
  readonly preys: readonly GroundPoint[];
  /** The other enemies on the ground, which do not share its place. */
  readonly others: readonly Enemy[];
}

interface Outcome {
  readonly enemy: Enemy;
  /** Where its attack touched the ground in this step. */
  readonly blasts: readonly Blast[];
}

const NO_BLASTS: readonly Blast[] = [];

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
function findPrey(enemy: Enemy, preys: readonly GroundPoint[], meters: number): GroundPoint | null {
  let nearest: GroundPoint | null = null;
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

export function feetOf({ radius }: Enemy): number {
  return Math.max(radius * FEET_SHARE, BODY_RADIUS);
}

function moveEnemy(enemy: Enemy, meters: GroundPoint): GroundPoint {
  return moveBody(enemy, meters, feetOf(enemy));
}

function walkTo(enemy: Enemy, target: GroundPoint, speed: number): Enemy {
  const heading = headingAround({ ...enemy, feet: feetOf(enemy) }, target);
  const meters = Math.min(speed * STEP_SECONDS, metersBetween(enemy, target));
  const ahead = moveEnemy(enemy, { x: Math.sin(heading) * meters, z: Math.cos(heading) * meters });

  return {
    ...enemy,
    ...ahead,
    heading: turnTowards(enemy.heading, heading, approach(TURN_PER_SECOND, STEP_SECONDS)),
  };
}

function fallSeconds({ height }: Perch): number {
  return Math.sqrt((2 * height) / FALL_GRAVITY);
}

function hang(enemy: Enemy, preys: readonly GroundPoint[]): Enemy {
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

function fall(enemy: Enemy, action: ActionOf<"falling">, preys: readonly GroundPoint[]): Enemy {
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
function calmDown(enemy: Enemy, preys: readonly GroundPoint[]): Enemy {
  const { sight } = ENEMIES[enemy.kind];
  const full = fullHealthOf(enemy);

  if (findPrey(enemy, preys, sight) !== null) {
    return start(enemy, { kind: "chase", steps: 0 });
  }

  const health = Math.min(enemy.health + full * RECOVERY_PER_SECOND * STEP_SECONDS, full);
  const isAngry = enemy.isAngry && health < full;

  return {
    ...(isHome(enemy) ? enemy : walkTo(enemy, enemy.home, speedOf(enemy) * HOME_PACE)),
    health,
    isAngry,
  };
}

/** The leap ends where a body fits. What is thrown flies over everything, and a bomb goes nowhere. */
function aimAt(enemy: Enemy, prey: GroundPoint): GroundPoint {
  const { explodes, leapMeters } = ENEMIES[enemy.kind];
  const { x, z } = explodes ? enemy : prey;

  return leapMeters > 0 ? moveEnemy(enemy, { x: x - enemy.x, z: z - enemy.z }) : { x, z };
}

function chase(enemy: Enemy, preys: readonly GroundPoint[]): Enemy {
  const { range, comfort, attacks } = ENEMIES[enemy.kind];
  const speed = speedOf(enemy);
  const prey = findPrey(enemy, preys, chaseMetersOf(enemy));

  if (prey === null) {
    return start(enemy, { kind: "calm", steps: 0 });
  }

  const gap = metersBetween(enemy, prey);

  if (gap < comfort) {
    const back = walkTo(enemy, pointAhead(enemy, headingTo(prey, enemy), RETREAT_METERS), speed);

    // With its back against a wall it fights instead of pushing forever.
    if (metersBetween(enemy, back) > speed * STEP_SECONDS * 0.5) {
      return back;
    }
  }

  if (gap <= range) {
    return start(enemy, {
      kind: "windup",
      steps: 0,
      target: aimAt(enemy, prey),
      left: attacks - 1,
    });
  }

  return walkTo(enemy, prey, speed);
}

function warn(enemy: Enemy, action: ActionOf<"windup">): Enemy {
  const { x, z } = enemy;
  const { steps, left } = action;
  // A light blow may still push who is about to blow up, and the mark goes along.
  const target = ENEMIES[enemy.kind].explodes ? { x, z } : action.target;
  // Right over its target it has no side to turn to.
  const heading =
    metersBetween(enemy, target) < SHORTEST_AIM
      ? enemy.heading
      : turnTowards(
          enemy.heading,
          headingTo(enemy, target),
          approach(AIM_PER_SECOND, STEP_SECONDS),
        );

  if (steps < stepsIn(warningSeconds(enemy))) {
    return { ...enemy, heading, action: { ...action, target } };
  }

  return { ...enemy, heading, action: { kind: "attack", steps: 0, from: { x, z }, target, left } };
}

/** The attack is over: another one starts at once if there is somebody to take it, or it rests. */
function finishAttack(enemy: Enemy, left: number, preys: readonly GroundPoint[]): Enemy {
  if (ENEMIES[enemy.kind].explodes) {
    return { ...enemy, health: 0, action: { kind: "dying", steps: 0 } };
  }

  const prey = left > 0 ? findPrey(enemy, preys, ENEMIES[enemy.kind].range) : null;

  return start(
    enemy,
    prey === null
      ? { kind: "rest", steps: 0 }
      : { kind: "windup", steps: 0, target: aimAt(enemy, prey), left: left - 1 },
  );
}

/** Follows the leap or the thrown nut until it touches the ground. */
function attack(enemy: Enemy, action: ActionOf<"attack">, preys: readonly GroundPoint[]): Outcome {
  const { flightSeconds, leapMeters, blastRadius } = ENEMIES[enemy.kind];
  const damage = damageOf(enemy);
  const { from, target, left } = action;
  const share = shareOf(action, flightSeconds);
  const moved: Enemy =
    leapMeters > 0
      ? {
          ...enemy,
          x: lerp(from.x, target.x, share),
          z: lerp(from.z, target.z, share),
          height: Math.sin(share * Math.PI) * leapMeters,
        }
      : enemy;

  if (share < 1) {
    return { enemy: moved, blasts: NO_BLASTS };
  }

  return {
    enemy: finishAttack({ ...moved, height: 0 }, left, preys),
    blasts: landingsOf(enemy.kind, target).map(({ x, z }) => ({
      x,
      z,
      radius: blastRadius,
      damage,
    })),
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

/** Falls like a stone when the ice caught it in the air, and leaves the ice only on the ground. */
function thaw(enemy: Enemy, { steps, seconds }: ActionOf<"frozen">): Enemy {
  const fallen = AIR_GRAVITY * steps * STEP_SECONDS ** 2;
  const height = Math.max(enemy.height - fallen, 0);

  return height === 0 ? pause({ ...enemy, height }, seconds) : { ...enemy, height };
}

/** Stands still for a while, and then goes back to the fight. */
function pause(enemy: Enemy, seconds: number): Enemy {
  return enemy.action.steps >= stepsIn(seconds) ? start(enemy, { kind: "chase", steps: 0 }) : enemy;
}

function die(enemy: Enemy): Enemy {
  return enemy.action.steps >= stepsIn(ENEMY_LIFE.dying)
    ? start(enemy, { kind: "gone", steps: 0 })
    : enemy;
}

function regrow(enemy: Enemy, preys: readonly GroundPoint[]): Enemy {
  const isWatched = preys.some((prey) => metersBetween(enemy.home, prey) < REGROW_METERS);

  return enemy.action.steps < stepsIn(ENEMIES[enemy.kind].returnSeconds) || isWatched
    ? enemy
    : { ...hangEnemy(enemy), heading: headingTo(enemy.home, enemy.perch) };
}

/** What it does by itself, without an attack that lands. */
function live(enemy: Enemy, action: QuietAction, preys: readonly GroundPoint[]): Enemy {
  switch (action.kind) {
    case "hanging":
      return hang(enemy, preys);
    case "falling":
      return fall(enemy, action, preys);
    case "waking":
      return pause(enemy, ENEMY_LIFE.waking);
    case "calm":
      return calmDown(enemy, preys);
    case "chase":
      return chase(enemy, preys);
    case "windup":
      return warn(enemy, action);
    default:
      return endure(enemy, action, preys);
  }
}

/** Without a default, so a new action that nobody handles is a type error. */
function endure(enemy: Enemy, action: WaitingAction, preys: readonly GroundPoint[]): Enemy {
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
      return thaw(enemy, action);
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

function act(enemy: Enemy, { preys }: Around): Outcome {
  if (isGettingAngry(enemy)) {
    const roaring = start(enemy, { kind: "roar", steps: 0 });

    return { enemy: { ...roaring, isAngry: true }, blasts: NO_BLASTS };
  }

  return enemy.action.kind === "attack"
    ? attack(enemy, enemy.action, preys)
    : { enemy: live(enemy, enemy.action, preys), blasts: NO_BLASTS };
}

/** Slides from the last blow, and out of the bodies of the others. */
function slide(enemy: Enemy, others: readonly Enemy[]): Enemy {
  const { id, push, radius, height } = enemy;
  const isPushed = Math.hypot(push.x, push.z) >= WEAKEST_PUSH;

  if (!isInReach(enemy) || (height > 0 && !isPushed)) {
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
  const slid = slide(before, around.others);
  const chillSteps = Math.max(slid.chillSteps - 1, 0);
  const action = { ...slid.action, steps: slid.action.steps + 1 };

  return act({ ...slid, chillSteps, action }, around);
}
