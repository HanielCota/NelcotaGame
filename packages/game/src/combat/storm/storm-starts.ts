import { metersBetween, pointAhead } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import { hasFullPower, type Player } from "../../players/player";
import { stepsIn } from "../../time";
import { canCut, canSwing } from "../action";
import { aimPlace, aimSkill, headingTowards } from "../aiming/aim";
import { type Foe, gapTo } from "../foe";
import { type Move, ROLL } from "../moves";
import { COMBO_SECONDS, DODGE } from "../skills";
import { stepIntoSwing } from "../stride";
import { type UpgradedMove, waitSteps } from "../upgrades";
import type { TopStage } from "./storm-action";
import {
  afterJump,
  hasSpeed,
  isAscended,
  mostMarks,
  type StormForm,
  stormWaitShare,
} from "./storm-form";
import { landingAt } from "./storm-jumps";
import { keepMarks, type StormMark, throwDagger } from "./storm-marks";
import {
  ASCENSION,
  DAGGER_FAN,
  JUDGEMENT,
  MARK_JUMP,
  MARKED_DAGGER,
  MASSACRE,
  STORM_CUTS,
  STORM_EXECUTION,
  STORM_RETURN,
  type StormStep,
  THUNDER_TOP,
  UNTOUCHABLE,
} from "./storm-skills";

/** Where a cut wants the skin of its target. The daggers are short. */
const BEST_GAP = 0.8;

const NEXT_CUT: Record<StormStep, StormStep> = { 0: 1, 1: 2, 2: 3, 3: 0 };

/** Far enough to point at any mark. */
const MARK_SIGHT = 40;

type Start = Move["start"];

function withStorm(player: Player, change: (storm: StormForm) => Partial<StormForm>): Player {
  const { storm } = player;

  return storm === null ? player : { ...player, storm: { ...storm, ...change(storm) } };
}

function stormWait(player: Player, move: UpgradedMove, seconds: number): number {
  return waitSteps(player, move, seconds * stormWaitShare(player));
}

function startCut(player: Player, command: Command, foes: readonly Foe[]): Player {
  const cut = player.storm?.cut;
  const combo = cut !== undefined && cut.steps > 0 ? cut.next : 0;
  const { stride, seconds } = STORM_CUTS[combo];
  const { heading, meters } = stepIntoSwing(player, command, foes, { stride, bestGap: BEST_GAP });

  return withStorm(
    {
      ...player,
      heading,
      action: { kind: "stormCut", steps: 0, combo, meters, isQuick: hasSpeed(player, 2) },
    },
    () => ({ cut: { next: NEXT_CUT[combo], steps: stepsIn(seconds + COMBO_SECONDS) } }),
  );
}

/** One dagger, or the seven of the fan. They are his from this step on, so he may already jump. */
function addDaggers(player: Player, storm: StormForm, heading: number): Partial<StormForm> {
  const { nextMark } = storm;
  const isFan = isAscended(player);
  const { daggers, spread } = DAGGER_FAN;
  const turns = isFan
    ? Array.from({ length: daggers }, (_, dagger) => (dagger / (daggers - 1) - 0.5) * spread)
    : [0];
  const thrown = turns.map((turn, dagger) =>
    throwDagger(nextMark + dagger, player, heading + turn, isFan),
  );

  return {
    nextMark: nextMark + thrown.length,
    marks: keepMarks([...storm.marks, ...thrown], mostMarks(player)),
  };
}

function startDagger(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { storm, waits } = player;
  const heading = aimSkill(player, command, foes);
  const thrown: Player = { ...player, heading, action: { kind: "daggerThrow", steps: 0 } };

  if (storm === null || isAscended(player)) {
    return withStorm(thrown, (now) => addDaggers(player, now, heading));
  }

  const recharge = stormWait(player, "whirlwind", MARKED_DAGGER.secondsPerCharge);
  const daggers = Math.max(storm.daggers - 1, 0);
  const daggerSteps = storm.daggerSteps === 0 ? recharge : storm.daggerSteps;

  return withStorm(
    // The button only waits when no dagger is left.
    { ...thrown, waits: { ...waits, whirlwind: daggers === 0 ? daggerSteps : 0 } },
    (now) => ({ ...addDaggers(player, now, heading), daggers, daggerSteps }),
  );
}

/** The top starts to turn in the hand. He goes on walking, throwing and jumping with it. */
function callTop(player: Player): Player {
  return withStorm({ ...player, action: { kind: "topCall", steps: 0 } }, () => ({ topSteps: 0 }));
}

function stageOfTop(steps: number): TopStage {
  if (steps >= stepsIn(THUNDER_TOP.stages[2].after)) {
    return 2;
  }

  return steps >= stepsIn(THUNDER_TOP.stages[1].after) ? 1 : 0;
}

function startTop(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { x, z, storm, waits } = player;

  return withStorm(
    {
      ...player,
      heading: aimSkill(player, command, foes),
      action: {
        kind: "thunderTop",
        steps: 0,
        from: { x, z },
        stage: stageOfTop(storm?.topSteps ?? 0),
        isJumped: storm !== null && storm.jumpedSteps > 0,
      },
      waits: { ...waits, dash: stormWait(player, "dash", THUNDER_TOP.wait) },
    },
    () => ({ topSteps: null, jumpedSteps: 0 }),
  );
}

/** The mark that he points at. Without a pointer, the last one that he left. */
export function pointedMark(
  player: Pick<Player, "x" | "z" | "heading" | "storm">,
  command: Command,
  foes: readonly Foe[],
): StormMark | undefined {
  const marks = player.storm?.marks ?? [];
  const locked = marks.find(({ foe }) => foe !== null && foe === command.lockedOn);

  if (command.target === null || locked !== undefined) {
    return locked ?? marks.at(-1);
  }

  const pointed = aimPlace(player, command, foes, MARK_SIGHT);

  return marks.toSorted(
    (one, other) => metersBetween(pointed, one) - metersBetween(pointed, other),
  )[0];
}

function startJump(player: Player, command: Command, foes: readonly Foe[]): Player {
  const mark = pointedMark(player, command, foes);

  if (mark === undefined) {
    return player;
  }

  const { x, z, waits } = player;
  const carrier = foes.find(({ id }) => id === mark.foe);
  const heading = headingTowards(player, mark) ?? player.heading;
  const beyond = carrier === undefined ? 0 : carrier.radius + MARK_JUMP.beyond;
  const target = landingAt(player, pointAhead(mark, heading, beyond));
  const wait = isAscended(player) ? 0 : waitSteps(player, "parry", MARK_JUMP.wait);

  return withStorm(
    {
      ...player,
      heading,
      action: { kind: "markJump", steps: 0, from: { x, z }, target, foe: carrier?.id ?? null },
      waits: { ...waits, parry: wait },
      safeSteps: Math.max(player.safeSteps, stepsIn(MARK_JUMP.arrivesAt)),
    },
    // The dagger that he goes to leaves the ground or the air. A mark in somebody stays.
    (storm) => ({
      ...afterJump(storm, { x, z }, stepsIn(STORM_RETURN.openFor)),
      marks: carrier === undefined ? storm.marks.filter(({ id }) => id !== mark.id) : storm.marks,
    }),
  );
}

/** Who he may cut now: everybody with a mark, or anybody who is near in the supreme form. */
function executionFoes(player: Player, foes: readonly Foe[]): readonly string[] {
  const marked = (player.storm?.marks ?? []).map(({ foe }) => foe);

  return foes
    .filter((foe) => isAscended(player) || marked.includes(foe.id))
    .filter((foe) => gapTo(player, foe) <= STORM_EXECUTION.farthest)
    .toSorted((one, other) => gapTo(player, one) - gapTo(player, other))
    .slice(0, STORM_EXECUTION.mostTargets)
    .map(({ id }) => id);
}

function startExecution(player: Player, _command: Command, foes: readonly Foe[]): Player {
  const targets = executionFoes(player, foes);

  if (targets.length === 0) {
    return player;
  }

  const isMassacre = isAscended(player);
  const cutting = isMassacre
    ? MASSACRE.cuts * MASSACRE.secondsPerCut
    : targets.length * STORM_EXECUTION.secondsPerCut;

  return {
    ...player,
    action: { kind: "stormExecution", steps: 0, foes: targets, isMassacre },
    waits: { ...player.waits, form: stepsIn(STORM_EXECUTION.wait * stormWaitShare(player)) },
    safeSteps: Math.max(player.safeSteps, stepsIn(STORM_EXECUTION.startsAt + cutting)),
  };
}

/** Back to where the last jump started. The supreme form does not leave: every blow misses him. */
function startRoll(player: Player, command: Command, foes: readonly Foe[]): Player {
  const { x, z, storm } = player;

  if (storm !== null && isAscended(player) && storm.guardWait === 0) {
    return withStorm(ROLL.start(player, command, foes), () => ({
      guardSteps: stepsIn(UNTOUCHABLE.lasts),
      guardWait: stepsIn(UNTOUCHABLE.wait),
    }));
  }

  if (storm === null || storm.back === null || storm.backWait > 0 || isAscended(player)) {
    return ROLL.start(player, command, foes);
  }

  const target = landingAt(player, storm.back);

  return withStorm(
    {
      ...player,
      waits: { ...player.waits, dodge: stepsIn(DODGE.wait) },
      action: { kind: "stormReturn", steps: 0, from: { x, z }, target },
      safeSteps: Math.max(player.safeSteps, stepsIn(STORM_RETURN.arrivesAt)),
    },
    (now) => ({
      ...afterJump(now, { x, z }, 0),
      back: null,
      backWait: stepsIn(STORM_RETURN.wait * stormWaitShare(player)),
    }),
  );
}

/** Nobody hurts who is turning into something else. */
function startAscension(player: Player): Player {
  return {
    ...player,
    action: { kind: "ascension", steps: 0 },
    safeSteps: Math.max(player.safeSteps, stepsIn(ASCENSION.restsAt)),
  };
}

function startJudgement(player: Player, command: Command, foes: readonly Foe[]): Player {
  const target = landingAt(player, aimPlace(player, command, foes, JUDGEMENT.farthest));

  return {
    ...player,
    heading: headingTowards(player, target) ?? player.heading,
    action: { kind: "judgement", steps: 0, target },
    safeSteps: Math.max(player.safeSteps, stepsIn(JUDGEMENT.restsAt)),
  };
}

function skillOf(
  want: "whirlwind" | "dash" | "parry" | "form",
  canStart: (player: Player) => boolean,
  start: Start,
): Move {
  return {
    want,
    isReady: (player) => player.waits[want] === 0 && canCut(player.action) && canStart(player),
    start,
  };
}

function hasTop({ storm }: Player): boolean {
  return storm !== null && storm.topSteps !== null;
}

function hasMark({ storm }: Player): boolean {
  return storm !== null && storm.marks.length > 0;
}

function hasMarkedFoe(player: Player): boolean {
  return isAscended(player) || (player.storm?.marks ?? []).some(({ foe }) => foe !== null);
}

/** What he does behind each button, in this order when somebody asks for many things at once. */
export const STORM_MOVES: readonly Move[] = [
  { ...ROLL, start: startRoll },
  {
    want: "skySword",
    isReady: (player) => isAscended(player) && canCut(player.action),
    start: startJudgement,
  },
  {
    want: "skySword",
    isReady: (player) => hasFullPower(player) && canCut(player.action),
    start: startAscension,
  },
  // In the supreme form the jumps tire nobody.
  {
    ...skillOf("parry", (player) => hasMark(player) && isAscended(player), startJump),
    isFree: true,
  },
  skillOf("parry", hasMark, startJump),
  skillOf("form", hasMarkedFoe, startExecution),
  // The first press already paid for it.
  { ...skillOf("dash", hasTop, startTop), isFree: true },
  skillOf("dash", (player) => !hasTop(player), callTop),
  {
    ...skillOf("whirlwind", isAscended, startDagger),
    isFree: true,
  },
  skillOf("whirlwind", ({ storm }) => storm !== null && storm.daggers > 0, startDagger),
  { want: "swing", isReady: ({ action }) => canSwing(action), start: startCut },
];

/** A top that turns for too long leaves the hand by itself. */
export function hurryTop({ storm }: Player, command: Command): Command {
  const isLate = storm !== null && (storm.topSteps ?? 0) >= stepsIn(THUNDER_TOP.longest);

  return isLate ? { ...command, wants: ["dash"] } : command;
}
