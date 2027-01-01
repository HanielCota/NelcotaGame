import { BLEEDING } from "../combat/axe/bleeding";
import { BLAZE } from "../combat/bonfire/blaze";
import type { Whirlwind } from "../combat/called/whirlwind";
import { WIND } from "../combat/called/whirlwind";
import { ABYSS_FIRE } from "../combat/eclipse/crystals";
import { gapTo } from "../combat/foe";
import { STRIKE_EFFECTS, type StrikeKind } from "../combat/strikes";
import { renewedWound } from "../combat/wounds/wound";
import { approach, lerp, wrapTurn } from "../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../geometry/shapes";
import { fitsBody, moveBody } from "../movement/body";
import { STEP_SECONDS, stepsIn } from "../time";
import type { Enemy, EnemyAction } from "./enemy";
import { isUntouchable, leastHealthOf } from "./mind/outburst";
import { feetOf } from "./mind/walk";
import { BLOCKED_SHARE, isBlocked } from "./shield";
import { ENEMIES } from "./traits";

/** A boss finds its feet in this share of the time. */
const BOSS_DIZZY = 0.8;

/** Every blow on who is tired hurts this many times more. */
const TIRED_SHARE = 1.5;

/** Strong enough to stop even a boss. */
const STUNS_BOSSES: ReadonlySet<StrikeKind> = new Set(["finalCut"]);

/** The sword of the sky throws up everybody who has where to land. */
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
  /** The name of who gave it. */
  readonly who: string;
  readonly strike: StrikeKind;
  readonly damage: number;
  /** Where the force comes from. */
  readonly from: GroundPoint;
}

function pushedFrom(from: GroundPoint, enemy: GroundPoint, force: number): GroundPoint {
  return pointAhead({ x: 0, z: 0 }, headingTo(from, enemy), force);
}

/** Who is in the air has nowhere to stop, and nothing wakes up who is in the ice or dizzy. */
function keepsGoing({ kind }: EnemyAction, strike: StrikeKind): boolean {
  return (
    strike === "ember" ||
    kind === "attack" ||
    kind === "lifted" ||
    kind === "frozen" ||
    kind === "dizzy" ||
    (kind === "windup" && STRIKE_EFFECTS[strike].isLight)
  );
}

/** A leap goes over water and walls. Who stops there never gets out. */
function canStandHere(enemy: Enemy): boolean {
  return enemy.action.kind !== "attack" || fitsBody(enemy, feetOf(enemy));
}

/** The ice of this blow, or null when it brings none, the one of before lasts longer or it is a boss. */
function iceAfter(enemy: Enemy, strike: StrikeKind): EnemyAction | null {
  const { action, kind } = enemy;
  const seconds = STRIKE_EFFECTS[strike].freezeSeconds;
  const left = action.kind === "frozen" ? action.seconds - action.steps * STEP_SECONDS : 0;

  return seconds > left && !ENEMIES[kind].isBoss && canStandHere(enemy)
    ? { kind: "frozen", steps: 0, seconds }
    : null;
}

/** Null when this blow makes nobody dizzy. The ice already holds who is inside it. */
function dizzyAfter(enemy: Enemy, strike: StrikeKind): EnemyAction | null {
  const { isBoss } = ENEMIES[enemy.kind];
  const seconds = STRIKE_EFFECTS[strike].dizzySeconds * (isBoss ? BOSS_DIZZY : 1);
  const isUnmoved = isBoss && !STUNS_BOSSES.has(strike);
  const isHeld = isUnmoved || enemy.action.kind === "frozen" || enemy.action.kind === "tired";

  return seconds === 0 || isHeld || !canStandHere(enemy)
    ? null
    : { kind: "dizzy", steps: 0, seconds };
}

function actionAfter(enemy: Enemy, health: number, strike: StrikeKind): EnemyAction {
  const { action, kind } = enemy;

  if (health === 0) {
    return { kind: "dying", steps: 0 };
  }

  if (STRIKE_EFFECTS[strike].isQuiet) {
    return action;
  }

  const stopped = iceAfter(enemy, strike) ?? dizzyAfter(enemy, strike);

  if (stopped !== null) {
    return stopped;
  }

  if (ENEMIES[kind].isBoss) {
    return action;
  }

  if (strike === "skySword" && canStandHere(enemy)) {
    return { kind: "lifted", steps: 0, climb: TOSS_CLIMB };
  }

  return keepsGoing(action, strike) ? action : { kind: "hurt", steps: 0 };
}

/** A fire does not take away the push of the blow that lit it. */
function pushAfter(enemy: Enemy, action: EnemyAction, { strike, from }: Blow): GroundPoint {
  if (strike === "ember" || STRIKE_EFFECTS[strike].isQuiet) {
    return enemy.push;
  }

  const isStill = ENEMIES[enemy.kind].isBoss || action.kind === "frozen";

  return pushedFrom(from, enemy, isStill ? 0 : STRIKE_EFFECTS[strike].push);
}

/** The enemy with the fire of who has this name, which starts its time again. */
export function setAblaze(enemy: Enemy, who: string): Enemy {
  return { ...enemy, blazeSteps: renewedWound(enemy.blazeSteps, BLAZE), blazeBy: who };
}

/** Nobody walks or strikes with sheets around the whole body. A boss is too big for them, and only slower. */
export function wrapEnemy(enemy: Enemy, seconds: number): Enemy {
  if (ENEMIES[enemy.kind].isBoss) {
    return { ...enemy, slowSteps: Math.max(enemy.slowSteps, stepsIn(seconds)) };
  }

  return enemy.action.kind === "frozen" || !canStandHere(enemy)
    ? enemy
    : { ...enemy, action: { kind: "dizzy", steps: 0, seconds } };
}

/** How much of a blow an enemy feels: less behind a shield, and more when it is tired. */
export function shareFelt(enemy: Enemy, blow: Pick<Blow, "strike" | "from">): number {
  if (isUntouchable(enemy)) {
    return 0;
  }

  if (isBlocked(enemy, blow)) {
    return BLOCKED_SHARE;
  }

  return enemy.action.kind === "tired" ? TIRED_SHARE : 1;
}

/** The enemy after a blow. With no health left, it dies. A mini boss does not even move. */
export function hurtEnemy(enemy: Enemy, blow: Blow): Enemy {
  if (isUntouchable(enemy)) {
    return enemy;
  }

  const { who, strike, damage } = blow;
  const { chillSeconds, slowSeconds, bleeds, burns, blazes } = STRIKE_EFFECTS[strike];
  const health = Math.max(enemy.health - damage, leastHealthOf(enemy));

  if (health > 0 && isBlocked(enemy, blow)) {
    return { ...enemy, health };
  }

  const action = actionAfter(enemy, health, strike);

  return {
    ...(blazes ? setAblaze(enemy, who) : enemy),
    health,
    push: pushAfter(enemy, action, blow),
    chillSteps: Math.max(enemy.chillSteps, stepsIn(chillSeconds)),
    slowSteps: Math.max(enemy.slowSteps, stepsIn(slowSeconds)),
    bleedSteps: bleeds ? renewedWound(enemy.bleedSteps, BLEEDING) : enemy.bleedSteps,
    woundedBy: bleeds ? who : enemy.woundedBy,
    burnSteps: burns ? renewedWound(enemy.burnSteps, ABYSS_FIRE) : enemy.burnSteps,
    burntBy: burns ? who : enemy.burntBy,
    action,
  };
}

/** The wind hurts a mini boss too, but does not lift it, nor who is leaping over the water. */
export function isCaughtByWind(wind: GroundPoint, enemy: Enemy): boolean {
  return !ENEMIES[enemy.kind].isBoss && canStandHere(enemy) && gapTo(wind, enemy) <= WIND.reach;
}

/** How something brings who is around to its middle. */
export interface Pull {
  readonly reach: number;
  readonly metersPerSecond: number;
  /** Closer than this it pulls nobody. */
  readonly closestMeters: number;
}

/** One step closer to the middle of the hole. A boss does not even move, nor who is in the air. */
export function pullEnemy(enemy: Enemy, hole: GroundPoint, pull: Pull): Enemy {
  const isHeavy = ENEMIES[enemy.kind].isBoss || enemy.height > 0 || !canStandHere(enemy);
  const meters = metersBetween(enemy, hole);
  const isInside = gapTo(hole, enemy) <= pull.reach && meters > pull.closestMeters;

  if (isHeavy || !isInside) {
    return enemy;
  }

  const pulled = Math.min(pull.metersPerSecond * STEP_SECONDS, meters);
  const { x, z } = pointAhead({ x: 0, z: 0 }, headingTo(enemy, hole), pulled);

  return { ...enemy, ...moveBody(enemy, { x, z }, feetOf(enemy)) };
}

/** Turns an enemy around the eye of the wind, which went from one place to another. */
export function carryEnemy(enemy: Enemy, from: GroundPoint, to: Whirlwind): Enemy {
  const angle = headingTo(from, enemy) + ORBIT_RADIANS_PER_SECOND * STEP_SECONDS;
  const gap = metersBetween(from, enemy);
  const closer = lerp(gap, ORBIT_METERS, approach(ORBIT_CLOSER_PER_SECOND, STEP_SECONDS));
  const place = pointAhead(to, angle, closer);
  const hold = HOLD_METERS[Number(enemy.id.at(-1)) % HOLD_METERS.length] ?? HOLD_METERS[0];

  return {
    ...enemy,
    ...moveBody(enemy, { x: place.x - enemy.x, z: place.z - enemy.z }),
    heading: wrapTurn(enemy.heading + TUMBLE_RADIANS_PER_SECOND * STEP_SECONDS),
    action: { kind: "lifted", steps: 0, climb: (hold - enemy.height) * CLIMB_PER_METER },
  };
}

/** The wind is over, and lets go of who it was carrying. */
export function releaseEnemy(enemy: Enemy, wind: GroundPoint): Enemy {
  return { ...enemy, push: pushedFrom(wind, enemy, WIND_THROW) };
}
