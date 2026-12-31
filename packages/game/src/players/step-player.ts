import { shareOf } from "../blessings/blessings";
import { type Action, canWalkAway, FREE, isPast, secondsOf } from "../combat/action";
import { aimShot, aimSkill, headingTowards, walkHeading } from "../combat/aiming/aim";
import { followLock } from "../combat/aiming/lock";
import { stepNight } from "../combat/axe/bat-night";
import { SHOTS, WALKING_SHOT } from "../combat/bow/bow-skills";
import { DART, TOTAL_ECLIPSE } from "../combat/eclipse/eclipse-skills";
import { type Foe, pushFromFoes } from "../combat/foe";
import { stepMirror } from "../combat/gravity/arcane-mirror";
import { stepHold } from "../combat/gravity/gravity-hold";
import { ARCANE_SHOT, LEVITATION } from "../combat/gravity/gravity-skills";
import { speedOf } from "../combat/pace";
import { FINISH } from "../combat/skills";
import { startMove } from "../combat/starts";
import { approach, turnTowards } from "../geometry/blend";
import { headingTo, metersBetween } from "../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../movement/body";
import { STEP_SECONDS, STEPS_PER_SECOND } from "../time";
import type { Command } from "./command";
import { gainPower, type Player, type Waits } from "./player";
import { drainIn, isDazed, isHeldInPlace, isStatue, paceOf, stepAilment } from "./vitals/ailments";
import { recoverHealth } from "./vitals/health";
import { recoverStamina } from "./vitals/stamina";

export const RUN_METERS_PER_SECOND = 5.6;

/** As fast as a whole roll, so rolling in the middle of a sprint does not hold anybody back. */
export const SPRINT_METERS_PER_SECOND = 8;

// Per second: a fifth of a second is enough to start, to stop or to turn around.
const SPEED_CHANGE = 16;
const TURN_CHANGE = 16;
const FINISH_TURN_CHANGE = 22;
const VOLLEY_TURN_CHANGE = 12;
const ECLIPSE_TURN_CHANGE = 9;

const STILL_METERS_PER_SECOND = 0.02;

interface Intent extends Pick<Player, "heading" | "speed"> {
  /** To where the feet go, when it is not to where the body looks. */
  readonly way?: number;
}

function walkOf(player: Player, command: Command): Intent {
  const { heading, speed } = player;
  const effort =
    Math.hypot(command.walk.x, command.walk.z) * paceOf(player) * (1 + shareOf(player, "breeze"));
  const isSprinting = command.isSprinting && !isDazed(player);
  const wanted = effort * (isSprinting ? SPRINT_METERS_PER_SECOND : RUN_METERS_PER_SECOND);

  return {
    heading: turnTowards(
      heading,
      walkHeading(command) ?? heading,
      approach(TURN_CHANGE, STEP_SECONDS),
    ),
    speed: speed + (wanted - speed) * approach(SPEED_CHANGE, STEP_SECONDS),
  };
}

type WalkingShot = Extract<Action, { kind: "shot" | "astralDart" | "arcaneShot" }>;

const RELEASES = { astralDart: DART.releasesAt, arcaneShot: ARCANE_SHOT.releasesAt } as const;

/** When the shot leaves the hand, in seconds. */
function releaseOf(action: WalkingShot): number {
  return action.kind === "shot" ? SHOTS[action.combo].releasesAt : RELEASES[action.kind];
}

/** Until the shot leaves, the arms follow who it aims at. The feet may go to another side. */
function moveShooting(
  player: Player,
  action: WalkingShot,
  command: Command,
  foes: readonly Foe[],
): Intent {
  const hasLeft = isPast(action, releaseOf(action));
  const heading = hasLeft ? player.heading : aimShot(player, command, foes);

  return strafe(player, command, { heading, metersPerSecond: WALKING_SHOT.metersPerSecond });
}

/** The feet go to one side, and the body looks at another one. */
function strafe(
  player: Player,
  command: Command,
  { heading, metersPerSecond }: { heading: number; metersPerSecond: number },
): Intent {
  const way = walkHeading(command);

  if (way === null) {
    return { heading, speed: 0 };
  }

  const effort = Math.hypot(command.walk.x, command.walk.z) * paceOf(player);
  const wanted = effort * metersPerSecond;

  return {
    heading,
    speed: player.speed + (wanted - player.speed) * approach(SPEED_CHANGE, STEP_SECONDS),
    way,
  };
}

/** The skills that turn to the aim while they go on, and how fast each one turns now. */
function skillTurnOf(action: Action): number {
  if (action.kind === "iceVolley") {
    return VOLLEY_TURN_CHANGE;
  }

  // The black sun follows the aim until its light leaves, and then it cannot turn anymore.
  return action.kind === "totalEclipse" && !isPast(action, TOTAL_ECLIPSE.firesAt)
    ? ECLIPSE_TURN_CHANGE
    : 0;
}

/** The feet are free while the hands hold somebody in the air, and the body follows the place. */
function carry(
  player: Player,
  action: Extract<Action, { kind: "levitation" | "collapse" }>,
  command: Command,
): Intent {
  const looks = headingTowards(player, action.target) ?? player.heading;

  return strafe(player, command, {
    heading: turnTowards(player.heading, looks, approach(TURN_CHANGE, STEP_SECONDS)),
    metersPerSecond: action.kind === "levitation" ? LEVITATION.metersPerSecond : 0,
  });
}

/** What leaves the hands free of the feet. Null for a move that decides both. */
function moveCasting(player: Player, command: Command, foes: readonly Foe[]): Intent | null {
  const { action } = player;

  if (action.kind === "shot" || action.kind === "astralDart" || action.kind === "arcaneShot") {
    return moveShooting(player, action, command, foes);
  }

  return action.kind === "levitation" || action.kind === "collapse"
    ? carry(player, action, command)
    : null;
}

function intentOf(player: Player, command: Command, foes: readonly Foe[]): Intent {
  const { action, heading } = player;

  if (isStatue(player)) {
    return { heading, speed: 0 };
  }

  if (action.kind === "free") {
    return walkOf(player, command);
  }

  const casting = moveCasting(player, command, foes);

  if (casting !== null) {
    return casting;
  }

  const speed = speedOf(action);

  const skillTurn = skillTurnOf(action);

  if (skillTurn > 0) {
    const aim = action.kind === "iceVolley" ? aimShot : aimSkill;
    const turn = approach(skillTurn, STEP_SECONDS);

    return { heading: turnTowards(heading, aim(player, command, foes), turn), speed };
  }

  if (action.kind !== "counter" || !isPast(action, FINISH.turnsAt)) {
    return { heading, speed };
  }

  // The second strike of the answer turns back to who gave the blow.
  const foe = foes.find(({ id }) => id === action.foe);
  const back = foe === undefined ? heading : headingTo(player, foe);

  return { heading: turnTowards(heading, back, approach(FINISH_TURN_CHANGE, STEP_SECONDS)), speed };
}

/** Who runs or jumps through a foe is not stopped by it. Everybody else goes around. */
const THROUGH_FOES: ReadonlySet<Action["kind"]> = new Set([
  "dash",
  "counter",
  "dodge",
  "frostLeap",
  "batPounce",
  "umbralStep",
]);

function countDown(waits: Waits): Waits {
  return {
    dodge: Math.max(waits.dodge - 1, 0),
    whirlwind: Math.max(waits.whirlwind - 1, 0),
    dash: Math.max(waits.dash - 1, 0),
    parry: Math.max(waits.parry - 1, 0),
    drink: Math.max(waits.drink - 1, 0),
  };
}

function nextAction(action: Action): Action {
  if (action.kind === "free") {
    return action;
  }

  const next = { ...action, steps: action.steps + 1 };

  return isPast(next, secondsOf(next)) ? FREE : next;
}

/** The common attack of each weapon. */
const COMBO_ACTIONS: ReadonlySet<Action["kind"]> = new Set([
  "swing",
  "shot",
  "cleave",
  "astralDart",
  "arcaneShot",
]);

/** The power of the mage comes back with time, and sooner with the star. */
function recoverPower(player: Player): number {
  const { hero, power } = player;

  return hero === "eclipseMage" ? gainPower(player, 1 + shareOf(player, "star")).power : power;
}

function startOrLeave(player: Player, command: Command, foes: readonly Foe[]): Player {
  const started = startMove(player, command, foes);

  // Whoever goes on striking keeps the pace of the combo, and walks inside its steps.
  const { kind } = player.action;
  const isStriking = COMBO_ACTIONS.has(kind) && command.wants.includes("swing");
  const isLeaving =
    started === player &&
    !isStriking &&
    walkHeading(command) !== null &&
    canWalkAway(player.action);

  return isLeaving ? { ...player, action: FREE } : started;
}

/** One step of 1/60 of a second of somebody's life. The command must be clean. */
export function stepPlayer(player: Player, asked: Command, foes: readonly Foe[]): Player {
  const command = followLock(asked, foes);
  const started = stepHold(startOrLeave(player, command, foes), asked, foes);
  const { heading, speed, way = heading } = intentOf(started, command, foes);
  const meters = isHeldInPlace(started) ? 0 : speed * STEP_SECONDS;
  const ahead = moveBody(player, { x: Math.sin(way) * meters, z: Math.cos(way) * meters });
  const place = THROUGH_FOES.has(started.action.kind)
    ? ahead
    : moveBody(ahead, pushFromFoes(ahead, BODY_RADIUS, foes));

  // A wall takes the speed away. Being pushed out of a corner is not running, and gives none.
  const moved = Math.min(metersBetween(player, place) * STEPS_PER_SECOND, speed);

  return {
    ...started,
    x: place.x,
    z: place.z,
    heading,
    speed: moved < STILL_METERS_PER_SECOND ? 0 : moved,
    action: nextAction(started.action),
    waits: countDown(started.waits),
    combo: { ...started.combo, steps: Math.max(started.combo.steps - 1, 0) },
    health: recoverHealth(started) - (drainIn(started)?.damage ?? 0),
    safeSteps: Math.max(started.safeSteps - 1, 0),
    breathlessSteps: Math.max(started.breathlessSteps - 1, 0),
    stamina: recoverStamina(started),
    windedSteps: Math.max(started.windedSteps - 1, 0),
    unarmedSteps: Math.max(started.unarmedSteps - 1, 0),
    night: stepNight(started),
    mirror: stepMirror(started),
    power: recoverPower(started),
    ailment: stepAilment(started.ailment),
    resistSteps: Math.max(started.resistSteps - 1, 0),
  };
}
