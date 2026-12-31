import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import type { Foe } from "../foe";
import { waitSteps } from "../upgrades";
import { quickened } from "./storm-action";
import {
  ascend,
  CALM_STORM,
  endAscension,
  isAscended,
  mostMarks,
  type StormForm,
  stormWaitShare,
} from "./storm-form";
import { cageOf, keepMarks, markFoe, stepMark } from "./storm-marks";
import {
  ASCENSION,
  JUDGEMENT,
  MARK_JUMP,
  MARKED_DAGGER,
  STORM_CUTS,
  TRIANGLE_CAGE,
} from "./storm-skills";
import { BURST_STEPS, reachedByCut } from "./storm-strikes";

function down(steps: number): number {
  return Math.max(steps - 1, 0);
}

function stepDaggers(
  player: Player,
  { daggers, daggerSteps }: StormForm,
): Pick<StormForm, "daggers" | "daggerSteps"> {
  if (daggers >= MARKED_DAGGER.charges) {
    return { daggers, daggerSteps: 0 };
  }

  if (daggerSteps > 1) {
    return { daggers, daggerSteps: daggerSteps - 1 };
  }

  const seconds = MARKED_DAGGER.secondsPerCharge * stormWaitShare(player);
  const more = daggers + 1;

  return {
    daggers: more,
    daggerSteps: more < MARKED_DAGGER.charges ? waitSteps(player, "whirlwind", seconds) : 0,
  };
}

/** Three daggers on the ground close a cage by themselves, and it needs time before another one. */
function stepCage({
  cage,
  cageWait,
  marks,
}: Pick<StormForm, "cage" | "cageWait" | "marks">): Pick<StormForm, "cage" | "cageWait"> {
  if (cage !== null) {
    const steps = cage.steps - 1;

    return { cage: steps > 0 ? { ...cage, steps } : null, cageWait: down(cageWait) };
  }

  const corners = cageWait > 0 ? null : cageOf(marks);

  return corners === null
    ? { cage: null, cageWait: down(cageWait) }
    : {
        cage: { corners, steps: stepsIn(TRIANGLE_CAGE.lasts) },
        cageWait: stepsIn(TRIANGLE_CAGE.wait),
      };
}

/** The way back closes with time. */
function stepBack(back: StormForm["back"]): StormForm["back"] {
  return back === null || back.steps <= 1 ? null : { ...back, steps: back.steps - 1 };
}

/** Every clock and every dagger of his, one step later. */
function tick(player: Player, storm: StormForm, foes: readonly Foe[]): StormForm {
  const { action } = player;
  const hasLanded =
    isAscended(player) && action.kind === "markJump" && isNow(action, MARK_JUMP.arrivesAt);
  const speedSteps = down(storm.speed.steps);
  const moved = storm.marks.map((mark) => stepMark(mark, foes)).filter((mark) => mark !== null);
  const marks = keepMarks(moved, mostMarks(player));

  return {
    ...storm,
    ...stepDaggers(player, storm),
    ...stepCage({ ...storm, marks }),
    marks,
    ascendedSteps: down(storm.ascendedSteps),
    cut: { ...storm.cut, steps: down(storm.cut.steps) },
    topSteps: storm.topSteps === null ? null : storm.topSteps + 1,
    speed: { charges: speedSteps > 0 ? storm.speed.charges : 0, steps: speedSteps },
    jumpedSteps: down(storm.jumpedSteps),
    back: stepBack(storm.back),
    backWait: down(storm.backWait),
    guardSteps: down(storm.guardSteps),
    guardWait: down(storm.guardWait),
    burstWait: hasLanded && storm.burstWait === 0 ? BURST_STEPS : down(storm.burstWait),
    missedBy: null,
  };
}

/** The last cut of the combo leaves a mark on the closest one that it reached. */
function markWithCut(player: Player, storm: StormForm, foes: readonly Foe[]): StormForm {
  const { action } = player;

  if (
    action.kind !== "stormCut" ||
    action.combo !== 3 ||
    !isNow(action, quickened(action, STORM_CUTS[3].landsAt))
  ) {
    return storm;
  }

  const [closest] = reachedByCut(player, action, foes);

  return closest === undefined
    ? storm
    : {
        ...storm,
        nextMark: storm.nextMark + 1,
        marks: keepMarks([...storm.marks, markFoe(storm.nextMark, closest)], mostMarks(player)),
      };
}

/** One step of what only he has, after his body moved. Who fell loses all of it. */
export function stepStorm(player: Player, foes: readonly Foe[]): Player {
  const { storm, action } = player;

  if (storm === null) {
    return player;
  }

  if (action.kind === "fallen") {
    return { ...(isAscended(player) ? endAscension(player) : player), storm: CALM_STORM };
  }

  const next = { ...player, storm: markWithCut(player, tick(player, storm, foes), foes) };

  if (action.kind === "ascension" && isNow(action, ASCENSION.opensAt)) {
    return ascend(next);
  }

  // The time does not end it in the middle of the last blow: that blow does.
  const isJudging = action.kind === "judgement";
  const isOver = isJudging
    ? isNow(action, JUDGEMENT.restsAt)
    : isAscended(player) && !isAscended(next);

  return isOver ? endAscension(next) : next;
}
