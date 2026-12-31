import type { GroundPoint } from "../geometry/shapes";
import type { Want } from "../players/command";
import { STEP_SECONDS, stepsIn, type Underway } from "../time";
import { type AxeAction, axeTimingOf, isAxeAction } from "./axe/axe-action";
import { type BonfireAction, bonfireTimingOf, isBonfireAction } from "./bonfire/bonfire-action";
import { type BowAction, bowTimingOf, isBowAction } from "./bow/bow-action";
import { type EclipseAction, eclipseTimingOf, isEclipseAction } from "./eclipse/eclipse-action";
import { isLeafAction, type LeafAction, leafTimingOf } from "./leaves/leaf-action";
import { isPaperAction, type PaperAction, paperTimingOf } from "./paper/paper-action";
import {
  type ComboStep,
  COUNTER,
  DASH,
  DODGE,
  FINISH,
  type MoveTiming,
  PARRY,
  SKY_SWORD,
  SWINGS,
  WHIRLWIND,
} from "./skills";
import { isStormAction, type StormAction, stormTimingOf } from "./storm/storm-action";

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
  | AxeAction
  | EclipseAction
  | BonfireAction
  | LeafAction
  | PaperAction
  | StormAction
  /** The health is over. It only ends beside the campfire, when somebody helps. */
  | (Underway & { readonly kind: "fallen" });

export type ActiveAction = Exclude<Action, { kind: "free" }>;

/** The ones that no bow, no axe and no magic are needed for. */
type SwordAction = Exclude<
  ActiveAction,
  BowAction | AxeAction | EclipseAction | BonfireAction | LeafAction | PaperAction | StormAction
>;

/** What somebody can start by asking for it, or by answering a blow. Nobody asks to fall. */
export type MoveKind = Exclude<ActiveAction["kind"], "fallen">;

export const FREE: Action = { kind: "free" };

/** The button behind each action. Nobody asks for an answer, for the end of a move, or to fall. */
const WANTS_OF: Record<ActiveAction["kind"], Want | null> = {
  dodge: "dodge",
  swing: "swing",
  shot: "swing",
  whirlwind: "whirlwind",
  arrowRain: "whirlwind",
  dash: "dash",
  skySword: "skySword",
  sunShot: "skySword",
  parry: "parry",
  iceVolley: "dash",
  frostLeap: "parry",
  cleave: "swing",
  axeThrow: "whirlwind",
  batPounce: "dash",
  batCall: "parry",
  nightfall: "skySword",
  astralDart: "swing",
  lunarSeal: "whirlwind",
  constellation: "dash",
  umbralStep: "parry",
  totalEclipse: "skySword",
  spark: "swing",
  hearthCall: "whirlwind",
  flameLane: "dash",
  emberCloak: "parry",
  meteorCall: "skySword",
  starThrow: "swing",
  butterflyCall: "whirlwind",
  whiteBurial: "dash",
  sheetDance: "parry",
  oceanCall: "skySword",
  detonation: "form",
  cloneCall: "clones",
  bombThrow: "bomb",
  nobleCut: "swing",
  leafVolley: "swing",
  whiteRay: "whirlwind",
  leafControl: "whirlwind",
  leafRecall: "whirlwind",
  conjuredCut: "whirlwind",
  lightPrison: "dash",
  celestialBlast: "dash",
  extermination: "dash",
  crucifixion: "dash",
  flashStep: "parry",
  execution: "parry",
  spiritDance: "parry",
  leafRelease: "form",
  leafRebuild: "form",
  swordArena: "form",
  sentence: "form",
  supremeRelease: "skySword",
  emperorRise: "skySword",
  finalCut: "skySword",
  stormCut: "swing",
  daggerThrow: "whirlwind",
  topCall: "dash",
  thunderTop: "dash",
  markJump: "parry",
  stormReturn: "dodge",
  stormExecution: "form",
  ascension: "skySword",
  judgement: "skySword",
  counter: null,
  paperSwarm: null,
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

/** Nothing takes its place before the end. */
function commitment(seconds: number): MoveTiming {
  return { seconds, cutAt: Infinity, restsAt: Infinity, swingsAt: Infinity };
}

/** A perfect answer has two strikes, and a common one has only the first. */
function counterTiming(isPerfect: boolean): MoveTiming {
  const seconds = isPerfect ? FINISH.seconds : COUNTER.seconds;
  const answeredAt = isPerfect ? FINISH.landsAt : COUNTER.cutsAt;

  return { seconds, cutAt: answeredAt, restsAt: answeredAt, swingsAt: answeredAt };
}

function swordTimingOf(action: SwordAction): MoveTiming {
  switch (action.kind) {
    case "swing": {
      const { seconds, restsAt } = SWINGS[action.combo];

      return { seconds, cutAt: 0, restsAt, swingsAt: Infinity };
    }

    case "whirlwind": {
      const { seconds, releasesAt, restsAt } = WHIRLWIND;

      return { seconds, cutAt: releasesAt, restsAt, swingsAt: restsAt };
    }

    case "dash": {
      const { seconds, landsAt, restsAt } = DASH;

      return { seconds, cutAt: landsAt, restsAt, swingsAt: landsAt };
    }

    case "skySword": {
      const { seconds, callsAt, restsAt } = SKY_SWORD;

      return { seconds, cutAt: callsAt, restsAt, swingsAt: restsAt };
    }

    case "counter":
      return counterTiming(action.isPerfect);
    case "dodge":
      return commitment(DODGE.seconds);
    case "parry":
      return commitment(PARRY.seconds);
    case "fallen":
      return commitment(Infinity);
  }
}

function timingOf(action: ActiveAction): MoveTiming {
  if (isAxeAction(action)) {
    return axeTimingOf(action);
  }

  if (isEclipseAction(action)) {
    return eclipseTimingOf(action);
  }

  if (isBonfireAction(action)) {
    return bonfireTimingOf(action);
  }

  if (isPaperAction(action)) {
    return paperTimingOf(action);
  }

  if (isLeafAction(action)) {
    return leafTimingOf(action);
  }

  if (isStormAction(action)) {
    return stormTimingOf(action);
  }

  return isBowAction(action) ? bowTimingOf(action) : swordTimingOf(action);
}

/** Seconds from the start of an action until the body is free again. */
export function secondsOf(action: ActiveAction): number {
  return timingOf(action).seconds;
}

/** If a skill or a roll may take the place of the action. */
export function canCut(action: Action): boolean {
  return action.kind === "free" || isPast(action, timingOf(action).cutAt);
}

/** If whoever wants to walk may leave the action before its end. */
export function canWalkAway(action: Action): boolean {
  return action.kind !== "free" && isPast(action, timingOf(action).restsAt);
}

/** A swing waits for the one before it, and only for what a skill still has to do. */
export function canSwing(action: Action): boolean {
  return action.kind === "free" || isPast(action, timingOf(action).swingsAt);
}

/** The move that began in the last step, or null. */
export function startedMove(action: Action): MoveKind | null {
  if (action.kind === "free" || action.kind === "fallen") {
    return null;
  }

  return action.steps === 1 ? action.kind : null;
}
