import type { GroundPoint } from "../geometry/shapes";
import type { Want } from "../players/command";
import { STEP_SECONDS, stepsIn } from "../time";
import { type BowAction, bowTimingOf, isBowAction } from "./bow/bow-action";
import {
  type ComboStep,
  COUNTER,
  DASH,
  DODGE,
  FINISH,
  PARRY,
  SKY_SWORD,
  SWINGS,
  WHIRLWIND,
} from "./skills";

interface Underway {
  /** Steps since it started. */
  readonly steps: number;
}

/** What a body is doing. Only one thing at a time. */
export type Action =
  | { readonly kind: "free" }
  | (Underway & { readonly kind: "dodge" })
  | (Underway & {
      readonly kind: "swing";
      readonly combo: ComboStep;
      /** The step forward that goes with it. */
      readonly meters: number;
    })
  | (Underway & { readonly kind: "whirlwind" })
  | (Underway & { readonly kind: "dash"; readonly from: GroundPoint })
  | (Underway & { readonly kind: "skySword"; readonly target: GroundPoint })
  | (Underway & { readonly kind: "parry" })
  | (Underway & {
      readonly kind: "counter";
      readonly from: GroundPoint;
      /** Who gave the blow. */
      readonly foe: string;
      readonly meters: number;
      readonly isPerfect: boolean;
    })
  | BowAction
  /** The health is over. It only ends when the person asks to rise. */
  | (Underway & { readonly kind: "fallen" });

export type ActiveAction = Exclude<Action, { kind: "free" }>;

/** The ones that no bow is needed for. */
type SwordAction = Exclude<Action, BowAction>;

/** What somebody can start by asking for it, or by answering a blow. Nobody asks to fall. */
export type MoveKind = Exclude<ActiveAction["kind"], "fallen">;

export const FREE: Action = { kind: "free" };

/** The button behind each action. Nobody asks for an answer, or to fall. */
const WANTS_OF: Record<ActiveAction["kind"], Want | null> = {
  dodge: "dodge",
  swing: "swing",
  shot: "swing",
  whirlwind: "whirlwind",
  arrowRain: "whirlwind",
  dash: "dash",
  leapShot: "dash",
  skySword: "skySword",
  sunShot: "skySword",
  parry: "parry",
  quickShots: "parry",
  iceVolley: "dash",
  frostLeap: "parry",
  counter: null,
  fallen: null,
};

export function wantOf({ kind }: ActiveAction): Want | null {
  return WANTS_OF[kind];
}

export function elapsedOf({ steps }: Underway): number {
  return steps * STEP_SECONDS;
}

/** If this moment of the action is already behind. */
export function isPast({ steps }: Underway, seconds: number): boolean {
  return steps >= stepsIn(seconds);
}

/** If this moment of the action happened in the last step. */
export function isNow({ steps }: Underway, seconds: number): boolean {
  return steps === stepsIn(seconds);
}

function secondsOfSwordMove(action: Exclude<ActiveAction, BowAction>): number {
  switch (action.kind) {
    case "dodge":
      return DODGE.seconds;
    case "swing":
      return SWINGS[action.combo].seconds;
    case "whirlwind":
      return WHIRLWIND.seconds;
    case "dash":
      return DASH.seconds;
    case "skySword":
      return SKY_SWORD.seconds;
    case "parry":
      return PARRY.seconds;
    case "counter":
      return action.isPerfect ? FINISH.seconds : COUNTER.seconds;
    case "fallen":
      return Infinity;
  }
}

/** Seconds from the start of an action until the body is free again. */
export function secondsOf(action: ActiveAction): number {
  if (isBowAction(action)) {
    return bowTimingOf(action).seconds;
  }

  return secondsOfSwordMove(action);
}

/** A perfect answer has two strikes, and a common one has only the first. */
function hasAnswered(action: Action): boolean {
  if (action.kind !== "counter") {
    return false;
  }

  return isPast(action, action.isPerfect ? FINISH.landsAt : COUNTER.cutsAt);
}

function canCutSwordMove(action: SwordAction): boolean {
  switch (action.kind) {
    case "free":
    case "swing":
      return true;
    case "whirlwind":
      return isPast(action, WHIRLWIND.releasesAt);
    case "dash":
      return isPast(action, DASH.landsAt);
    case "skySword":
      return isPast(action, SKY_SWORD.callsAt);
    case "counter":
      return hasAnswered(action);
    case "dodge":
    case "parry":
    case "fallen":
      return false;
  }
}

/** A skill is cut only after it did its part, so it is never lost. A guard is a commitment. */
export function canCut(action: Action): boolean {
  if (isBowAction(action)) {
    return isPast(action, bowTimingOf(action).cutAt);
  }

  return canCutSwordMove(action);
}

function canWalkAwayFromSwordMove(action: SwordAction): boolean {
  switch (action.kind) {
    case "swing":
      return isPast(action, SWINGS[action.combo].restsAt);
    case "whirlwind":
      return isPast(action, WHIRLWIND.restsAt);
    case "dash":
      return isPast(action, DASH.restsAt);
    case "skySword":
      return isPast(action, SKY_SWORD.restsAt);
    case "free":
    case "dodge":
    case "parry":
    case "counter":
    case "fallen":
      return hasAnswered(action);
  }
}

/** If whoever wants to walk may leave the action before its end. */
export function canWalkAway(action: Action): boolean {
  if (isBowAction(action)) {
    return isPast(action, bowTimingOf(action).restsAt);
  }

  return canWalkAwayFromSwordMove(action);
}

function canSwingAfterSwordMove(action: SwordAction): boolean {
  switch (action.kind) {
    case "free":
      return true;
    case "dash":
      return isPast(action, DASH.landsAt);
    case "swing":
      return false;
    case "whirlwind":
    case "skySword":
    case "dodge":
    case "parry":
    case "counter":
    case "fallen":
      return canWalkAway(action);
  }
}

/** A swing waits for the one before it, and only for what a skill still has to do. */
export function canSwing(action: Action): boolean {
  if (isBowAction(action)) {
    return isPast(action, bowTimingOf(action).shootsAt);
  }

  return canSwingAfterSwordMove(action);
}
