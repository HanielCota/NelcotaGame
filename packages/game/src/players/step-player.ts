import { type Action, canWalkAway, FREE, isPast, secondsOf } from "../combat/action";
import { aimShot, walkHeading } from "../combat/aiming/aim";
import { canShootWalking, shotTimingOf, WALKING_SHOT } from "../combat/bow/bow-skills";
import { type Foe, pushFromFoes } from "../combat/foe";
import { speedOf } from "../combat/pace";
import { FINISH } from "../combat/skills";
import { startMove } from "../combat/starts";
import { approach, turnBetween } from "../geometry/blend";
import { headingTo } from "../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../movement/body";
import { STEP_SECONDS, STEPS_PER_SECOND } from "../time";
import type { Command } from "./command";
import { recoverHealth } from "./health";
import type { Player, Waits } from "./player";

export const RUN_METERS_PER_SECOND = 5.6;

/** As fast as a whole roll, so rolling in the middle of a sprint does not hold anybody back. */
export const SPRINT_METERS_PER_SECOND = 8;

// Per second: a fifth of a second is enough to start, to stop or to turn around.
const SPEED_CHANGE = 16;
const TURN_CHANGE = 16;
const FINISH_TURN_CHANGE = 22;
const VOLLEY_TURN_CHANGE = 12;

const STILL_METERS_PER_SECOND = 0.02;

interface Intent extends Pick<Player, "heading" | "speed"> {
  /** To where the feet go, when it is not to where the body looks. */
  readonly way?: number;
}

function turnTo(from: number, to: number, perSecond: number): number {
  return from + turnBetween(from, to) * approach(perSecond, STEP_SECONDS);
}

function walkOf({ heading, speed }: Player, command: Command): Intent {
  const effort = Math.hypot(command.walk.x, command.walk.z);
  const wanted = effort * (command.isSprinting ? SPRINT_METERS_PER_SECOND : RUN_METERS_PER_SECOND);

  return {
    heading: turnTo(heading, walkHeading(command) ?? heading, TURN_CHANGE),
    speed: speed + (wanted - speed) * approach(SPEED_CHANGE, STEP_SECONDS),
  };
}

/** The feet go to where they want, and until the arrow leaves the bow follows who it aims at. */
function walkShooting(
  player: Player,
  action: Extract<Action, { kind: "shot" }>,
  command: Command,
  foes: readonly Foe[],
): Intent {
  const way = walkHeading(command);

  if (way === null) {
    return { heading: player.heading, speed: 0 };
  }

  const { releasesAt } = shotTimingOf(action.combo, action.isQuick);
  const wanted = Math.hypot(command.walk.x, command.walk.z) * WALKING_SHOT.metersPerSecond;

  return {
    heading: isPast(action, releasesAt) ? player.heading : aimShot(player, command, foes),
    speed: player.speed + (wanted - player.speed) * approach(SPEED_CHANGE, STEP_SECONDS),
    way,
  };
}

function intentOf(player: Player, command: Command, foes: readonly Foe[]): Intent {
  const { action, heading } = player;

  if (action.kind === "free") {
    return walkOf(player, command);
  }

  if (action.kind === "shot" && canShootWalking(player.hero)) {
    return walkShooting(player, action, command, foes);
  }

  const speed = speedOf(action);

  if (action.kind === "iceVolley") {
    return { heading: turnTo(heading, aimShot(player, command, foes), VOLLEY_TURN_CHANGE), speed };
  }

  if (action.kind !== "counter" || !isPast(action, FINISH.turnsAt)) {
    return { heading, speed };
  }

  // The second strike of the answer turns back to who gave the blow.
  const foe = foes.find(({ id }) => id === action.foe);
  const back = foe === undefined ? heading : headingTo(player, foe);

  return { heading: turnTo(heading, back, FINISH_TURN_CHANGE), speed };
}

/** Who runs or jumps through a foe is not stopped by it. Everybody else goes around. */
const THROUGH_FOES: ReadonlySet<Action["kind"]> = new Set([
  "dash",
  "counter",
  "dodge",
  "leapShot",
  "frostLeap",
]);

function countDown(waits: Waits): Waits {
  return {
    dodge: Math.max(waits.dodge - 1, 0),
    whirlwind: Math.max(waits.whirlwind - 1, 0),
    dash: Math.max(waits.dash - 1, 0),
    parry: Math.max(waits.parry - 1, 0),
  };
}

function nextAction(action: Action): Action {
  if (action.kind === "free") {
    return action;
  }

  const next = { ...action, steps: action.steps + 1 };

  return isPast(next, secondsOf(next)) ? FREE : next;
}

function startOrLeave(player: Player, command: Command, foes: readonly Foe[]): Player {
  const started = startMove(player, command, foes);

  // Whoever goes on striking keeps the pace of the combo, and walks inside its steps.
  const { kind } = player.action;
  const isStriking = (kind === "swing" || kind === "shot") && command.wants.includes("swing");
  const isLeaving =
    started === player &&
    !isStriking &&
    walkHeading(command) !== null &&
    canWalkAway(player.action);

  return isLeaving ? { ...player, action: FREE } : started;
}

/** One step of 1/60 of a second of somebody's life. The command must be clean. */
export function stepPlayer(player: Player, command: Command, foes: readonly Foe[]): Player {
  const started = startOrLeave(player, command, foes);
  const { heading, speed, way = heading } = intentOf(started, command, foes);
  const meters = speed * STEP_SECONDS;
  const ahead = moveBody(player, { x: Math.sin(way) * meters, z: Math.cos(way) * meters });
  const { x, z } = THROUGH_FOES.has(started.action.kind)
    ? ahead
    : moveBody(ahead, pushFromFoes(ahead, BODY_RADIUS, foes));

  // A wall takes the speed away. Being pushed out of a corner is not running, and gives none.
  const moved = Math.min(Math.hypot(x - player.x, z - player.z) * STEPS_PER_SECOND, speed);

  return {
    ...started,
    x,
    z,
    heading,
    speed: moved < STILL_METERS_PER_SECOND ? 0 : moved,
    action: nextAction(started.action),
    waits: countDown(started.waits),
    combo: { ...started.combo, steps: Math.max(started.combo.steps - 1, 0) },
    quickSteps: Math.max(started.quickSteps - 1, 0),
    health: recoverHealth(started),
    safeSteps: Math.max(started.safeSteps - 1, 0),
    breathlessSteps: Math.max(started.breathlessSteps - 1, 0),
  };
}
