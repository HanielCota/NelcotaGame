import { FINISH } from "@nelcota/game";

import type { Pose } from "./pose";

/** The names of the animations inside the model that show one action from start to end. */
export const MOVES = [
  "dodge",
  "fall",
  "swingRight",
  "swingLeft",
  "spin",
  "whirlwind",
  "dash",
  "skySword",
  "parry",
  "counter",
  "finish",
] as const;

export type Move = (typeof MOVES)[number];

export interface PlayedMove {
  move: Move;
  /** Seconds since this animation started. */
  seconds: number;
}

const COMBO_MOVES = ["swingRight", "swingLeft", "spin"] as const;

/** Which animation shows the action of a body. Null while it only stands or runs. */
export function moveOf({ action, actionSeconds: seconds }: Pose): PlayedMove | null {
  if (action.kind === "free") {
    return null;
  }

  if (action.kind === "swing") {
    return { move: COMBO_MOVES[action.combo], seconds };
  }

  if (action.kind === "fallen") {
    return { move: "fall", seconds };
  }

  // A perfect answer turns around in the middle and strikes again.
  if (action.kind === "counter" && action.isPerfect && seconds >= FINISH.turnsAt) {
    return { move: "finish", seconds: seconds - FINISH.turnsAt };
  }

  return { move: action.kind, seconds };
}
