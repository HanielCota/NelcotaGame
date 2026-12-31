import { cutsOf, DIVINE_SPEED, JUDGEMENT, STORM_EXECUTION, type StormAction } from "@nelcota/game";

export const STORM_MOVES = [
  "dodge",
  "fall",
  "stormRight",
  "stormLeft",
  "stormLow",
  "stormFinish",
  "daggerThrow",
  "daggerFan",
  "topCall",
  "thunderTop",
  "greatTop",
  "markJump",
  "stormReturn",
  "flashRight",
  "flashLeft",
  "ascension",
  "judgement",
  "rise",
  "cheer",
] as const;

interface StormPlay {
  readonly move: (typeof STORM_MOVES)[number];
  readonly seconds: number;
}

const CUTS = ["stormRight", "stormLeft", "stormLow", "stormFinish"] as const;

/** How long the animation of one fast cut is. */
const FLASH_SECONDS = 0.12;

/** One cut to each side, squeezed into the time that each one has. */
function flashAt(seconds: number, secondsPerCut: number): StormPlay {
  const cut = Math.floor(Math.max(seconds, 0) / secondsPerCut);
  const share = Math.max(seconds, 0) / secondsPerCut - cut;

  return { move: cut % 2 === 0 ? "flashRight" : "flashLeft", seconds: share * FLASH_SECONDS };
}

function executionAt(
  action: Extract<StormAction, { kind: "stormExecution" }>,
  seconds: number,
): StormPlay {
  const { cuts, secondsPerCut } = cutsOf(action);
  // After the last cut he stays in it, until he is free.
  const last = cuts * secondsPerCut - 0.001;

  return flashAt(Math.min(seconds - STORM_EXECUTION.startsAt, last), secondsPerCut);
}

function judgementAt(seconds: number): StormPlay {
  const { cutsFrom, cuts, secondsPerCut } = JUDGEMENT;
  const isCutting = seconds >= cutsFrom && seconds < cutsFrom + cuts * secondsPerCut;

  return isCutting ? flashAt(seconds - cutsFrom, secondsPerCut) : { move: "judgement", seconds };
}

/** The runner of the storm has other gestures in the supreme form, and cuts without walking to them. */
export function stormMoveOf(action: StormAction, seconds: number, isAscended: boolean): StormPlay {
  switch (action.kind) {
    case "stormCut":
      return {
        move: CUTS[action.combo],
        seconds: action.isQuick ? seconds * DIVINE_SPEED.attackShare : seconds,
      };
    case "daggerThrow":
      return { move: isAscended ? "daggerFan" : "daggerThrow", seconds };
    case "thunderTop":
      return { move: isAscended ? "greatTop" : "thunderTop", seconds };
    case "stormExecution":
      return executionAt(action, seconds);
    case "judgement":
      return judgementAt(seconds);
    default:
      return { move: action.kind, seconds };
  }
}
