import { type Action, FINISH, type HeroKind } from "@nelcota/game";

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

export type Move = (
  | typeof SWORD_MOVES
  | typeof ICE_MOVES
  | typeof AXE_MOVES
  | typeof ECLIPSE_MOVES
  | typeof BONFIRE_MOVES
  | typeof GRAVITY_MOVES
)[number];

/** The names of the animations inside each model that show one action from start to end. */
export const HERO_MOVES: Record<HeroKind, readonly Move[]> = {
  swordswoman: SWORD_MOVES,
  iceArcher: ICE_MOVES,
  vampireMaid: AXE_MOVES,
  eclipseMage: ECLIPSE_MOVES,
  bonfireMage: BONFIRE_MOVES,
  gravityMage: GRAVITY_MOVES,
};

export interface PlayedMove {
  move: Move;
  /** Seconds since this animation started. */
  seconds: number;
}

/** The three blows of each common attack. */
const COMBOS = {
  swing: ["swingRight", "swingLeft", "spin"],
  shot: ["shotRight", "shotLow", "shotStrong"],
  cleave: ["cleaveRight", "cleaveLeft", "reap"],
  astralDart: ["astralDart", "astralDart", "strongDart"],
  spark: ["spark", "spark", "strongSpark"],
  arcaneShot: ["arcaneShot", "arcaneShot", "strongArcaneShot"],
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

/** The wand goes up once, and then only follows who floats, in a movement that ends where it starts. */
const LEVITATION_LOOP = { startsAt: 0.5, seconds: 2.4 } as const;

function levitationAt(seconds: number): number {
  const { startsAt, seconds: whole } = LEVITATION_LOOP;

  return seconds < startsAt ? seconds : startsAt + ((seconds - startsAt) % whole);
}

/** Which animation shows the action of a body. Null while it only stands or runs. */
export function moveOf({ action, actionSeconds: seconds }: Pose): PlayedMove | null {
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
      return { move: "levitation", seconds: levitationAt(seconds) };
    case "fallen":
      return { move: "fall", seconds };
    case "counter":
      return answerOf(action, seconds);
    default:
      return { move: action.kind, seconds };
  }
}
