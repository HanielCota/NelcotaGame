import { shareOf } from "../blessings/blessings";
import { type Action, canWalkAway, FREE, isPast, secondsOf } from "../combat/action";
import { aimShot, aimSkill, headingTowards, walkHeading } from "../combat/aiming/aim";
import { followLock } from "../combat/aiming/lock";
import { stepNight } from "../combat/axe/bat-night";
import { SPARK } from "../combat/bonfire/bonfire-skills";
import { SHOTS, WALKING_SHOT } from "../combat/bow/bow-skills";
import { DART, TOTAL_ECLIPSE } from "../combat/eclipse/eclipse-skills";
import { type Foe, pushFromFoes } from "../combat/foe";
import { stepMirror } from "../combat/gravity/arcane-mirror";
import { stepHold } from "../combat/gravity/gravity-hold";
import { ARCANE_SHOT, COLLAPSE, LEVITATION } from "../combat/gravity/gravity-skills";
import { paced } from "../combat/leaves/leaf-action";
import { formPace, stepForm } from "../combat/leaves/leaf-form";
import { EXECUTION, FINAL_CUT, LEAF_CONTROL, LEAF_WAVE } from "../combat/leaves/leaf-skills";
import { speedOf } from "../combat/pace";
import { FINISH } from "../combat/skills";
import { startMove } from "../combat/starts";
import { stormPace } from "../combat/storm/storm-form";
import { landingOf } from "../combat/storm/storm-jumps";
import { stepStorm } from "../combat/storm/storm-step";
import { approach, turnTowards } from "../geometry/blend";
import {
  type GroundPoint,
  headingTo,
  lengthOf,
  metersBetween,
  pointAhead,
} from "../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../movement/body";
import { STEP_SECONDS, STEPS_PER_SECOND } from "../time";
import type { Command } from "./command";
import { gainPower, type Player, type Waits } from "./player";
import { drainIn, isDazed, isHeldInPlace, isStatue, paceOf, stepAilment } from "./vitals/ailments";
import { stepBarrier } from "./vitals/barrier";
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
const FINAL_CUT_TURN_CHANGE = 10;

const STILL_METERS_PER_SECOND = 0.02;

interface Intent extends Pick<Player, "heading" | "speed"> {
  /** To where the feet go, when it is not to where the body looks. */
  readonly way?: number;
}

function walkOf(player: Player, command: Command): Intent {
  const { heading, speed } = player;
  const effort =
    lengthOf(command.walk.x, command.walk.z) *
    paceOf(player) *
    formPace(player) *
    stormPace(player) *
    (1 + shareOf(player, "breeze"));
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

type WalkingShot = Extract<
  Action,
  { kind: "shot" | "astralDart" | "spark" | "arcaneShot" | "leafVolley" }
>;

/** When the shot leaves the hand, in seconds. */
function releaseOf(action: WalkingShot): number {
  switch (action.kind) {
    case "shot":
      return SHOTS[action.combo].releasesAt;
    case "astralDart":
      return DART.releasesAt;
    case "spark":
      return SPARK.releasesAt;
    case "arcaneShot":
      return ARCANE_SHOT.releasesAt;
    case "leafVolley":
      return paced(action, LEAF_WAVE.releasesAt);
  }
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

  const effort = lengthOf(command.walk.x, command.walk.z) * paceOf(player) * formPace(player);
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

  // The last sword follows the aim until it starts to fall.
  if (action.kind === "finalCut" && !isPast(action, FINAL_CUT.aimsUntil)) {
    return FINAL_CUT_TURN_CHANGE;
  }

  // The black sun follows the aim until its light leaves, and then it cannot turn anymore.
  return action.kind === "totalEclipse" && !isPast(action, TOTAL_ECLIPSE.firesAt)
    ? ECLIPSE_TURN_CHANGE
    : 0;
}

const WALKING_SHOTS: ReadonlySet<Action["kind"]> = new Set([
  "shot",
  "astralDart",
  "spark",
  "arcaneShot",
  "leafVolley",
]);

/** The common attacks of who shoots, which let the feet go on. */
function isWalkingShot(action: Action): action is WalkingShot {
  return WALKING_SHOTS.has(action.kind);
}

/** The feet are free while the wand holds somebody in the air, and the body turns to them. */
function carry(
  player: Player,
  { place, metersPerSecond }: { place: GroundPoint; metersPerSecond: number },
  command: Command,
): Intent {
  const looks = headingTowards(player, place) ?? player.heading;

  return strafe(player, command, {
    heading: turnTowards(player.heading, looks, approach(TURN_CHANGE, STEP_SECONDS)),
    metersPerSecond,
  });
}

/** What leaves the hands free of the feet. Null for a move that decides both. */
function moveCasting(player: Player, command: Command, foes: readonly Foe[]): Intent | null {
  const { action } = player;

  if (isWalkingShot(action)) {
    return moveShooting(player, action, command, foes);
  }

  if (action.kind === "collapse") {
    const { metersPerSecond } = COLLAPSE;

    return carry(player, { place: action.target, metersPerSecond }, command);
  }

  if (action.kind === "leafControl") {
    return carry(player, { place: action.target, metersPerSecond: LEAF_CONTROL.walk }, command);
  }

  if (action.kind !== "levitation" || player.carried === null) {
    return null;
  }

  // Without a pointer it floats ahead of him, so the walk is what turns both.
  const isPointing = command.target !== null;
  const place = isPointing
    ? player.carried
    : pointAhead(player, walkHeading(command) ?? player.heading, 1);

  return carry(player, { place, metersPerSecond: LEVITATION.metersPerSecond }, command);
}

/** Who a strike that already went through somebody turns back to, or null. */
function turnsBackTo(action: Action): string | null {
  const isAnswering = action.kind === "counter" && isPast(action, FINISH.turnsAt);
  const isBehind = action.kind === "execution" && isPast(action, EXECUTION.turnsAt);

  return isAnswering || isBehind ? action.foe : null;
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

  const wanted = turnsBackTo(action);

  if (wanted === null) {
    return { heading, speed };
  }

  const foe = foes.find(({ id }) => id === wanted);
  const back = foe === undefined ? heading : headingTo(player, foe);

  return { heading: turnTowards(heading, back, approach(FINISH_TURN_CHANGE, STEP_SECONDS)), speed };
}

/** No foe stops who runs or jumps through it, or moves who fell. Everybody else goes around. */
const THROUGH_FOES: ReadonlySet<Action["kind"]> = new Set([
  "dash",
  "counter",
  "dodge",
  "frostLeap",
  "batPounce",
  "umbralStep",
  "flashStep",
  "spiritDance",
  "execution",
  "thunderTop",
  "markJump",
  "stormReturn",
  "stormExecution",
  "judgement",
  "fallen",
]);

function countDown(waits: Waits): Waits {
  return {
    dodge: Math.max(waits.dodge - 1, 0),
    whirlwind: Math.max(waits.whirlwind - 1, 0),
    dash: Math.max(waits.dash - 1, 0),
    parry: Math.max(waits.parry - 1, 0),
    drink: Math.max(waits.drink - 1, 0),
    form: Math.max(waits.form - 1, 0),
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
  "spark",
  "arcaneShot",
  "nobleCut",
  "leafVolley",
  "stormCut",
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
  const held = stepHold(startOrLeave(player, command, foes), asked, foes);
  const started = stepForm(held, command, foes);
  const { heading, speed, way = heading } = intentOf(started, command, foes);
  const meters = isHeldInPlace(started) ? 0 : speed * STEP_SECONDS;
  const ahead = moveBody(player, { x: Math.sin(way) * meters, z: Math.cos(way) * meters });
  const place = THROUGH_FOES.has(started.action.kind)
    ? ahead
    : moveBody(ahead, pushFromFoes(ahead, BODY_RADIUS, foes));

  const action = nextAction(started.action);
  const landing = landingOf({ ...place, heading }, action, foes);

  // A wall takes the speed away. Being pushed out of a corner is not running, and gives none.
  const moved = Math.min(metersBetween(player, place) * STEPS_PER_SECOND, speed);

  const stepped: Player = {
    ...started,
    x: place.x,
    z: place.z,
    heading,
    ...landing,
    speed: moved < STILL_METERS_PER_SECOND ? 0 : moved,
    action,
    waits: countDown(started.waits),
    combo: { ...started.combo, steps: Math.max(started.combo.steps - 1, 0) },
    health: recoverHealth(started) - (drainIn(started)?.damage ?? 0),
    safeSteps: Math.max(started.safeSteps - 1, 0),
    breathlessSteps: Math.max(started.breathlessSteps - 1, 0),
    stamina: recoverStamina(started),
    windedSteps: Math.max(started.windedSteps - 1, 0),
    unarmedSteps: Math.max(started.unarmedSteps - 1, 0),
    night: stepNight({ action, night: started.night }),
    mirror: stepMirror(started.mirror),
    power: recoverPower(started),
    ailment: stepAilment(started.ailment),
    resistSteps: Math.max(started.resistSteps - 1, 0),
    barrier: stepBarrier(started.barrier),
  };

  return stepStorm(stepped, foes);
}
