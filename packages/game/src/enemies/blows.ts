import type { StrikeKind } from "../combat/strikes";
import type { Whirlwind } from "../combat/whirlwind";
import { WIND } from "../combat/whirlwind";
import { approach, lerp } from "../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../geometry/shapes";
import { moveBody } from "../movement/body";
import { STEP_SECONDS } from "../time";
import { ENEMIES, type Enemy, type EnemyAction } from "./enemy";

/** Meters per second that each blow gives to who takes it. The wind carries instead of pushing. */
const PUSHES: Record<StrikeKind, number> = {
  swing: 4,
  spin: 9,
  dash: 5,
  counter: 3,
  finish: 11,
  whirlwind: 0,
  skySword: 20,
  arrow: 2,
  strongArrow: 8,
  leapArrow: 9,
  sunArrow: 16,
  arrowRain: 1,
  shove: 13,
};

/** A common cut or arrow hurts who is about to attack, and only a strong blow stops the attack. */
const LIGHT_STRIKES: ReadonlySet<StrikeKind> = new Set(["swing", "arrow", "arrowRain"]);

/** The sword of the sky throws up everybody who is still standing. */
const TOSS_CLIMB = 8;

/** Who was caught by the wind turns around the eye, and gets closer to it. */
const ORBIT_METERS = 1.35;
const ORBIT_CLOSER_PER_SECOND = 3;
const ORBIT_RADIANS_PER_SECOND = 5.4;
const TUMBLE_RADIANS_PER_SECOND = 8;
const CLIMB_PER_METER = 3.6;
const WIND_THROW = 9;

/** Different heights, so the bodies in the air do not go through each other. */
const HOLD_METERS = [1.5, 2.3, 3.1] as const;

export interface Blow {
  readonly strike: StrikeKind;
  readonly damage: number;
  /** Where the force comes from. */
  readonly from: GroundPoint;
}

function pushedFrom(from: GroundPoint, enemy: GroundPoint, force: number): GroundPoint {
  return pointAhead({ x: 0, z: 0 }, headingTo(from, enemy), force);
}

/** Who is in the air has nowhere to stop. */
function keepsGoing({ kind }: EnemyAction, strike: StrikeKind): boolean {
  return kind === "attack" || kind === "lifted" || (kind === "windup" && LIGHT_STRIKES.has(strike));
}

function actionAfter({ action, kind }: Enemy, health: number, strike: StrikeKind): EnemyAction {
  if (health === 0) {
    return { kind: "dying", steps: 0 };
  }

  if (ENEMIES[kind].isBoss) {
    return action;
  }

  if (strike === "skySword") {
    return { kind: "lifted", steps: 0, climb: TOSS_CLIMB };
  }

  return keepsGoing(action, strike) ? action : { kind: "hurt", steps: 0 };
}

/** The enemy after a blow. With no health left, it dies. A mini boss does not even move. */
export function hurtEnemy(enemy: Enemy, { strike, damage, from }: Blow): Enemy {
  const health = Math.max(enemy.health - damage, 0);
  const force = ENEMIES[enemy.kind].isBoss ? 0 : PUSHES[strike];

  return {
    ...enemy,
    health,
    push: pushedFrom(from, enemy, force),
    action: actionAfter(enemy, health, strike),
  };
}

/** The wind hurts a mini boss too, but does not lift it. */
export function isCaughtByWind(wind: GroundPoint, enemy: Enemy): boolean {
  if (ENEMIES[enemy.kind].isBoss) {
    return false;
  }

  return Math.hypot(enemy.x - wind.x, enemy.z - wind.z) - enemy.radius <= WIND.reach;
}

/** Turns an enemy around the eye of the wind, which went from one place to another. */
export function carryEnemy(enemy: Enemy, from: GroundPoint, to: Whirlwind): Enemy {
  const angle = headingTo(from, enemy) + ORBIT_RADIANS_PER_SECOND * STEP_SECONDS;
  const gap = Math.hypot(enemy.x - from.x, enemy.z - from.z);
  const closer = lerp(gap, ORBIT_METERS, approach(ORBIT_CLOSER_PER_SECOND, STEP_SECONDS));
  const place = pointAhead(to, angle, closer);
  const hold = HOLD_METERS[Number(enemy.id.at(-1)) % HOLD_METERS.length] ?? HOLD_METERS[0];

  return {
    ...enemy,
    ...moveBody(enemy, { x: place.x - enemy.x, z: place.z - enemy.z }),
    heading: enemy.heading + TUMBLE_RADIANS_PER_SECOND * STEP_SECONDS,
    action: { kind: "lifted", steps: 0, climb: (hold - enemy.height) * CLIMB_PER_METER },
  };
}

/** The wind is over, and lets go of who it was carrying. */
export function releaseEnemy(enemy: Enemy, wind: GroundPoint): Enemy {
  return { ...enemy, push: pushedFrom(wind, enemy, WIND_THROW) };
}
