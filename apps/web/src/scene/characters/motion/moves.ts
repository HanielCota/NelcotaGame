import { type Action, FINISH, type HeroKind, QUICK_SHOTS } from "@nelcota/game";

import type { Pose } from "../pose";

const SWORD_MOVES = [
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

const BOW_MOVES = [
  "dodge",
  "fall",
  "shotRight",
  "shotLow",
  "shotStrong",
  "arrowRain",
  "leapShot",
  "quickShots",
] as const;

const ICE_MOVES = [
  "dodge",
  "fall",
  "shotRight",
  "shotLow",
  "shotStrong",
  "arrowRain",
  "iceVolley",
  "frostLeap",
] as const;

export type Move =
  (typeof SWORD_MOVES)[number] | (typeof BOW_MOVES)[number] | (typeof ICE_MOVES)[number];

/** The names of the animations inside each model that show one action from start to end. */
export const HERO_MOVES: Record<HeroKind, readonly Move[]> = {
  swordswoman: SWORD_MOVES,
  hunter: BOW_MOVES,
  iceArcher: ICE_MOVES,
};

export interface PlayedMove {
  move: Move;
  /** Seconds since this animation started. */
  seconds: number;
}

const COMBO_MOVES = ["swingRight", "swingLeft", "spin"] as const;
const COMBO_SHOTS = ["shotRight", "shotLow", "shotStrong"] as const;

/** A perfect answer turns around in the middle and strikes again. */
function answerOf(
  { isPerfect }: Extract<Action, { kind: "counter" }>,
  seconds: number,
): PlayedMove {
  return isPerfect && seconds >= FINISH.turnsAt
    ? { move: "finish", seconds: seconds - FINISH.turnsAt }
    : { move: "counter", seconds };
}

/** Which animation shows the action of a body. Null while it only stands or runs. */
export function moveOf({ action, actionSeconds: seconds }: Pose): PlayedMove | null {
  switch (action.kind) {
    case "free":
      return null;
    case "swing":
      return { move: COMBO_MOVES[action.combo], seconds };
    case "shot":
      return {
        move: COMBO_SHOTS[action.combo],
        seconds: action.isQuick ? seconds * QUICK_SHOTS.rate : seconds,
      };
    case "sunShot":
      return { move: "shotStrong", seconds };
    case "fallen":
      return { move: "fall", seconds };
    case "counter":
      return answerOf(action, seconds);
    default:
      return { move: action.kind, seconds };
  }
}
