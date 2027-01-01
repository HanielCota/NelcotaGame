import { shareOf } from "../blessings/blessings";
import { type Action, canWalkAway, FREE, isPast, secondsOf, wantOf } from "../combat/action";
import { aimShot, aimSkill, headingTowards, walkHeading } from "../combat/aiming/aim";
import { followLock } from "../combat/aiming/lock";
import { stepNight } from "../combat/axe/bat-night";
import { SPARK } from "../combat/bonfire/bonfire-skills";
import { SHOTS, WALKING_SHOT } from "../combat/bow/bow-skills";
import { DART, TOTAL_ECLIPSE } from "../combat/eclipse/eclipse-skills";
import { type Foe, pushFromFoes } from "../combat/foe";
import { paced } from "../combat/leaves/leaf-action";
import { formPace, stepForm } from "../combat/leaves/leaf-form";
import { EXECUTION, FINAL_CUT, LEAF_CONTROL, LEAF_WAVE } from "../combat/leaves/leaf-skills";
import { speedOf } from "../combat/pace";
import { lastStarAt } from "../combat/paper/paper-action";
import { airSpeedOf, flyBody, isAloft, stepPaper } from "../combat/paper/paper-body";
import { PAPER_WINGS } from "../combat/paper/paper-skills";
import { FINISH } from "../combat/skills";
import { startMove } from "../combat/starts";
import { stormPace } from "../combat/storm/storm-form";
import { landingOf } from "../combat/storm/storm-jumps";
import { stepStorm } from "../combat/storm/storm-step";
import { approach, turnTowards } from "../geometry/blend";
import { type GroundPoint, headingTo, lengthOf, metersBetween } from "../geometry/shapes";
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

/** Who opens wings to go faster has no sprint: without breath for them he only runs. */
function paceOnFoot(player: Player, command: Command): number {
  const isSprinting = command.isSprinting && !isDazed(player) && player.paper === null;

  return airSpeedOf(player) ?? (isSprinting ? SPRINT_METERS_PER_SECOND : RUN_METERS_PER_SECOND);
}

function walkOf(player: Player, command: Command): Intent {
  const { heading, speed } = player;
  const effort =
    lengthOf(command.walk.x, command.walk.z) *
    paceOf(player) *
    formPace(player) *
    stormPace(player) *
    (1 + shareOf(player, "breeze"));
  const wanted = effort * paceOnFoot(player, command);

  return {
    heading: turnTowards(
      heading,
      walkHeading(command) ?? heading,
      approach(TURN_CHANGE, STEP_SECONDS),
    ),
    speed: speed + (wanted - speed) * approach(SPEED_CHANGE, STEP_SECONDS),
  };
}

const WALKING_SHOT_KINDS = [
  "shot",
  "astralDart",
  "spark",
  "starThrow",
  "leafVolley",
] as const satisfies readonly Action["kind"][];

type WalkingShot = Extract<Action, { kind: (typeof WALKING_SHOT_KINDS)[number] }>;

const WALKING_SHOTS: ReadonlySet<Action["kind"]> = new Set(WALKING_SHOT_KINDS);

/** The common attacks of who shoots, which let the feet go on. */
function isWalkingShot(action: Action): action is WalkingShot {
  return WALKING_SHOTS.has(action.kind);
}

/** When the shot leaves the hand, in seconds. */
function releaseOf(action: WalkingShot): number {
  switch (action.kind) {
    case "shot":
      return SHOTS[action.combo].releasesAt;
    case "astralDart":
      return DART.releasesAt;
    case "spark":
      return SPARK.releasesAt;
    case "starThrow":
      return lastStarAt(action.combo);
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
  const heading = isPast(action, releaseOf(action))
    ? player.heading
    : aimShot(player, command, foes);
  const metersPerSecond = airSpeedOf(player) ?? WALKING_SHOT.metersPerSecond;

  return strafe(player, command, { heading, metersPerSecond });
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

/** The feet are free while the hand leads something else, and the body turns to it. */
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

/** The wings close over the last place where he could stand, whatever he does meanwhile. */
function glideBack(player: Player, floor: GroundPoint): Intent {
  const speed = Math.min(
    PAPER_WINGS.metersPerSecond,
    metersBetween(player, floor) * STEPS_PER_SECOND,
  );

  return { heading: player.heading, speed, way: headingTo(player, floor) };
}

/** The feet of who throws sheets are free, on the ground and in the air. Null for everybody else. */
function movePaper(player: Player, command: Command): Intent | null {
  const { paper, action, heading } = player;

  if (paper?.flight === "landing") {
    return glideBack(player, paper.floor);
  }

  // The rolls are of everybody, and nothing goes on with who fell.
  if (paper === null || action.kind === "dodge" || action.kind === "fallen") {
    return null;
  }

  if (action.kind === "sheetDance" || action.kind === "paperSwarm") {
    return walkOf(player, command);
  }

  const metersPerSecond = airSpeedOf(player) ?? WALKING_SHOT.metersPerSecond;

  return strafe(player, command, { heading, metersPerSecond });
}

/** What leaves the hands free of the feet. Null for a move that decides both. */
function moveCasting(player: Player, command: Command, foes: readonly Foe[]): Intent | null {
  const { action } = player;

  if (isWalkingShot(action)) {
    return moveShooting(player, action, command, foes);
  }

  return action.kind === "leafControl"
    ? carry(player, { place: action.target, metersPerSecond: LEAF_CONTROL.walk }, command)
    : movePaper(player, command);
}

/** Who a strike that already went through somebody turns back to, or null. */
function turnsBackTo(action: Action): string | null {
  const isAnswering = action.kind === "counter" && isPast(action, FINISH.turnsAt);
  const isBehind = action.kind === "execution" && isPast(action, EXECUTION.turnsAt);

  return isAnswering || isBehind ? action.foe : null;
}

/** A skill that lets its owner turn to where they point. Null for every other move. */
function moveTurning(player: Player, command: Command, foes: readonly Foe[]): Intent | null {
  const { action, heading } = player;
  const skillTurn = skillTurnOf(action);

  if (skillTurn <= 0) {
    return null;
  }

  const aim = action.kind === "iceVolley" ? aimShot : aimSkill;
  const turn = approach(skillTurn, STEP_SECONDS);

  return {
    heading: turnTowards(heading, aim(player, command, foes), turn),
    speed: action.kind === "free" ? 0 : speedOf(action),
  };
}

/** Only the roll goes farther with the tumble. */
function moveSpeedOf(player: Player): number {
  const { action } = player;

  if (action.kind === "free") {
    return 0;
  }

  return action.kind === "dodge"
    ? speedOf(action) * (1 + shareOf(player, "tumble"))
    : speedOf(action);
}

function intentOf(player: Player, command: Command, foes: readonly Foe[]): Intent {
  const { action, heading } = player;

  if (isStatue(player)) {
    return { heading, speed: 0 };
  }

  if (action.kind === "free" && player.paper?.flight !== "landing") {
    return walkOf(player, command);
  }

  const led = moveCasting(player, command, foes) ?? moveTurning(player, command, foes);

  if (led !== null) {
    return led;
  }

  const speed = moveSpeedOf(player);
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
  "sheetDance",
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
    clones: Math.max(waits.clones - 1, 0),
  };
}

function nextAction(action: Action): Action {
  if (action.kind === "free") {
    return action;
  }

  const next = { ...action, steps: action.steps + 1 };

  return isPast(next, secondsOf(next)) ? FREE : next;
}

/** The power of the mage comes back with time. */
function recoverPower(player: Player): number {
  const { hero, power } = player;

  return hero === "eclipseMage" ? gainPower(player, 1).power : power;
}

function startOrLeave(player: Player, command: Command, foes: readonly Foe[]): Player {
  const started = startMove(player, command, foes);

  // Whoever goes on striking keeps the pace of the combo, and walks inside its steps.
  const { action } = player;
  const isStriking =
    action.kind !== "free" && wantOf(action) === "swing" && command.wants.includes("swing");
  const isLeaving =
    started === player && !isStriking && walkHeading(command) !== null && canWalkAway(action);

  return isLeaving ? { ...player, action: FREE } : started;
}

/** Where somebody is after going this far to one side. The air has neither walls nor foes. */
function placeAfter(player: Player, meters: GroundPoint, foes: readonly Foe[]): GroundPoint {
  if (isAloft(player)) {
    return flyBody(player, meters);
  }

  const ahead = moveBody(player, meters);

  return THROUGH_FOES.has(player.action.kind)
    ? ahead
    : moveBody(ahead, pushFromFoes(ahead, BODY_RADIUS, foes));
}

/** One step of 1/60 of a second of somebody's life. The command must be clean. */
export function stepPlayer(player: Player, asked: Command, foes: readonly Foe[]): Player {
  const command = followLock(asked, foes);
  const formed = stepForm(startOrLeave(player, command, foes), command, foes);
  const started = stepPaper(formed, command);
  const { heading, speed, way = heading } = intentOf(started, command, foes);
  const meters = isHeldInPlace(started) ? 0 : speed * STEP_SECONDS;
  const place = placeAfter(started, { x: Math.sin(way) * meters, z: Math.cos(way) * meters }, foes);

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
    jerkinSteps: Math.max(started.jerkinSteps - 1, 0),
    night: stepNight({ action, night: started.night }),
    power: recoverPower(started),
    ailment: stepAilment(started.ailment),
    resistSteps: Math.max(started.resistSteps - 1, 0),
    barrier: stepBarrier(started.barrier),
  };

  return stepStorm(stepped, foes);
}
