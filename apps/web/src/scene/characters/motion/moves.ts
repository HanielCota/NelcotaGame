import {
  type Action,
  FINISH,
  type HeroKind,
  isAscended,
  isLeafAction,
  isStormAction,
  type LeafAction,
  PRIDE,
  type StormAction,
} from "@nelcota/game";

import type { Pose } from "../pose";
import { STORM_MOVES, stormMoveOf } from "./storm-moves";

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
  "rise",
  "cheer",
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
  "rise",
  "cheer",
] as const;

const AXE_MOVES = [
  "dodge",
  "fall",
  "cleaveRight",
  "cleaveLeft",
  "reap",
  "axeThrow",
  "batPounce",
  "batCall",
  "nightfall",
  "rise",
  "cheer",
] as const;

const ECLIPSE_MOVES = [
  "dodge",
  "fall",
  "astralDart",
  "strongDart",
  "lunarSeal",
  "constellation",
  "umbralStep",
  "umbralBack",
  "totalEclipse",
  "rise",
  "cheer",
] as const;

const BONFIRE_MOVES = [
  "dodge",
  "fall",
  "spark",
  "strongSpark",
  "hearthCall",
  "flameLane",
  "emberCloak",
  "meteorCall",
  "rise",
  "cheer",
] as const;

const GRAVITY_MOVES = [
  "dodge",
  "fall",
  "arcaneShot",
  "strongArcaneShot",
  "levitation",
  "hurl",
  "repulsion",
  "arcaneMirror",
  "collapse",
  "crush",
  "rise",
  "cheer",
] as const;

const LEAF_MOVES = [
  "dodge",
  "fall",
  "nobleRight",
  "nobleLeft",
  "nobleHigh",
  "nobleSpin",
  "whiteRay",
  "lightPrison",
  "flashStep",
  "leafRelease",
  "leafRebuild",
  "leafWave",
  "seaWave",
  "floatingBlade",
  "leafControl",
  "imperialStorm",
  "leafRecall",
  "celestialBlast",
  "supremeRelease",
  "extermination",
  "execution",
  "swordArena",
  "conjuredCut",
  "crucifixion",
  "sentence",
  "emperorRise",
  "finalCut",
  "rise",
  "cheer",
] as const;

export type Move = (
  | typeof SWORD_MOVES
  | typeof ICE_MOVES
  | typeof AXE_MOVES
  | typeof ECLIPSE_MOVES
  | typeof BONFIRE_MOVES
  | typeof GRAVITY_MOVES
  | typeof LEAF_MOVES
  | typeof STORM_MOVES
)[number];

/** The names of the animations inside each model that show one action from start to end. */
export const HERO_MOVES: Record<HeroKind, readonly Move[]> = {
  swordswoman: SWORD_MOVES,
  iceArcher: ICE_MOVES,
  vampireMaid: AXE_MOVES,
  eclipseMage: ECLIPSE_MOVES,
  bonfireMage: BONFIRE_MOVES,
  gravityMage: GRAVITY_MOVES,
  leafSwordsman: LEAF_MOVES,
  stormRunner: STORM_MOVES,
};

export interface PlayedMove {
  move: Move;
  /** Seconds since this animation started. */
  seconds: number;
}

/** The blows of each common attack. */
const COMBOS = {
  swing: ["swingRight", "swingLeft", "spin"],
  shot: ["shotRight", "shotLow", "shotStrong"],
  cleave: ["cleaveRight", "cleaveLeft", "reap"],
  astralDart: ["astralDart", "astralDart", "strongDart"],
  spark: ["spark", "spark", "strongSpark"],
  arcaneShot: ["arcaneShot", "arcaneShot", "strongArcaneShot"],
  nobleCut: ["nobleRight", "nobleLeft", "nobleHigh", "nobleSpin"],
} as const satisfies Partial<Record<Action["kind"], readonly Move[]>>;

/** A perfect answer turns around in the middle and strikes again. */
function answerOf(
  { isPerfect }: Extract<Action, { kind: "counter" }>,
  seconds: number,
): PlayedMove {
  return isPerfect && seconds >= FINISH.turnsAt
    ? { move: "finish", seconds: seconds - FINISH.turnsAt }
    : { move: "counter", seconds };
}

/** What lasts for as long as the person wants: a start, and then a movement that ends where it starts. */
const LEVITATION_LOOP = { startsAt: 0.5, seconds: 2.4 } as const;
const CONTROL_LOOP = { startsAt: 0.3, seconds: 1.8 } as const;

function loopedAt(
  seconds: number,
  { startsAt, seconds: whole }: { readonly startsAt: number; readonly seconds: number },
): number {
  return seconds < startsAt ? seconds : startsAt + ((seconds - startsAt) % whole);
}

/** The same animation, played faster by who nobody hurts for a while. */
function hurried({ isQuick }: { readonly isQuick: boolean }, seconds: number): number {
  return isQuick ? seconds * PRIDE.quickShare : seconds;
}

/** The swordsman of the leaves has some moves that are not one animation from start to end. */
function leafMoveOf(action: LeafAction, seconds: number): PlayedMove {
  switch (action.kind) {
    case "nobleCut":
      return { move: COMBOS.nobleCut[action.combo], seconds: hurried(action, seconds) };
    case "leafControl":
      // In the garden there is no katana to point with.
      return {
        move: action.isStorm ? "imperialStorm" : "leafControl",
        seconds: loopedAt(seconds, CONTROL_LOOP),
      };
    case "leafVolley":
      return { move: action.shot, seconds: hurried(action, seconds) };
    case "spiritDance":
      return { move: "flashStep", seconds };
    default:
      return { move: action.kind, seconds };
  }
}

/** The ones that mean the same for everybody. */
function usualMoveOf(
  action: Exclude<Action, LeafAction | StormAction>,
  seconds: number,
): PlayedMove | null {
  if ("combo" in action) {
    return { move: COMBOS[action.kind][action.combo], seconds };
  }

  switch (action.kind) {
    case "free":
      return null;
    case "sunShot":
      return { move: "shotStrong", seconds };
    case "umbralStep":
      return { move: action.isBack ? "umbralBack" : "umbralStep", seconds };
    case "levitation":
      return { move: "levitation", seconds: loopedAt(seconds, LEVITATION_LOOP) };
    case "fallen":
      return { move: "fall", seconds };
    case "counter":
      return answerOf(action, seconds);
    default:
      return { move: action.kind, seconds };
  }
}

/** Which animation shows the action of a body. Null while it only stands or runs. */
export function moveOf(pose: Pose): PlayedMove | null {
  const { action, actionSeconds: seconds, storm = null } = pose;

  if (isLeafAction(action)) {
    return leafMoveOf(action, seconds);
  }

  if (isStormAction(action)) {
    return stormMoveOf(action, seconds, isAscended({ storm }));
  }

  return usualMoveOf(action, seconds);
}
