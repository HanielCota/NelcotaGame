import {
  type Action,
  AXE_THROW,
  FINAL_CUT,
  FLAME_LANE,
  HEARTH_CALL,
  ICE_VOLLEY,
  MARKED_DAGGER,
  RAIN_SHOT,
  SEAL_CALL,
  SHOTS,
  SUN_SHOT,
  WHIRLWIND,
  WHITE_RAY,
} from "@nelcota/game";

import type { Cue, HeardBody } from "./cue";

/** A correction of the server moves the start of an action less than this. More is another start. */
const RESTART_SECONDS = 0.12;

/** The last combo is the strongest one. */
const LAST_COMBO = 2;

type SteadyKind = Exclude<Action["kind"], "swing" | "shot">;

/** The blade is heard a little before its light. */
const FINAL_CUT_GATHERS = 0.15;

/** What each move sounds like, from its start. Null for what makes no sound of its own. */
const MOVE_CUES: Readonly<Record<SteadyKind, Cue | null>> = {
  free: null,
  cleave: { name: "swing" },
  axeThrow: { name: "swingSpin", waitSeconds: AXE_THROW.releasesAt },
  batPounce: { name: "dash" },
  batCall: { name: "whirlwind" },
  nightfall: { name: "skyCall" },
  fallen: null,
  dodge: { name: "roll" },
  whirlwind: { name: "whirlwind", waitSeconds: WHIRLWIND.releasesAt },
  dash: { name: "dash" },
  frostLeap: { name: "dash" },
  skySword: { name: "skyCall" },
  parry: { name: "guard" },
  counter: { name: "counterCut" },
  arrowRain: { name: "iceShot", waitSeconds: RAIN_SHOT.releasesAt },
  iceVolley: { name: "iceVolley", waitSeconds: ICE_VOLLEY.startsAt },
  sunShot: { name: "polarShot", waitSeconds: SUN_SHOT.releasesAt },
  astralDart: { name: "starShot" },
  lunarSeal: { name: "moonCall", waitSeconds: SEAL_CALL.callsAt },
  constellation: { name: "starVolley" },
  umbralStep: { name: "shadowStep" },
  totalEclipse: { name: "totalEclipse" },
  spark: { name: "starShot" },
  hearthCall: { name: "heal", waitSeconds: HEARTH_CALL.callsAt },
  flameLane: { name: "swingSpin", waitSeconds: FLAME_LANE.landsAt },
  emberCloak: { name: "guard" },
  meteorCall: { name: "skyCall" },
  starThrow: { name: "swing" },
  butterflyCall: { name: "whirlwind" },
  whiteBurial: { name: "swingSpin" },
  sheetDance: { name: "shadowStep" },
  cloneCall: { name: "guard" },
  bombThrow: { name: "swing" },
  detonation: { name: "guard" },
  oceanCall: { name: "skyCall" },
  paperSwarm: { name: "shadowStep" },
  nobleCut: { name: "swing" },
  leafVolley: { name: "swing" },
  whiteRay: { name: "polarShot", waitSeconds: WHITE_RAY.releasesAt },
  leafControl: { name: "whirlwind" },
  leafRecall: null,
  conjuredCut: { name: "swingSpin" },
  lightPrison: { name: "moonCall" },
  celestialBlast: { name: "starVolley" },
  extermination: { name: "moonCall" },
  crucifixion: { name: "starVolley" },
  flashStep: { name: "shadowStep" },
  spiritDance: { name: "shadowStep" },
  execution: { name: "shadowStep" },
  leafRelease: { name: "guard" },
  leafRebuild: { name: "guard" },
  supremeRelease: { name: "skyCall" },
  swordArena: { name: "skyCall" },
  sentence: { name: "skyCall" },
  emperorRise: { name: "skyCall" },
  stormCut: { name: "swing" },
  daggerThrow: { name: "starShot", waitSeconds: MARKED_DAGGER.releasesAt },
  topCall: { name: "moonCall", share: 0.7 },
  thunderTop: { name: "dash" },
  markJump: { name: "shadowStep" },
  stormReturn: { name: "shadowStep" },
  stormExecution: { name: "shadowStep" },
  ascension: { name: "skyCall" },
  judgement: { name: "skyCall" },
  finalCut: { name: "dash", waitSeconds: FINAL_CUT.landsAt - FINAL_CUT_GATHERS },
};

function cueOf(action: Action): Cue | null {
  if (action.kind === "swing") {
    return { name: action.combo === LAST_COMBO ? "swingSpin" : "swing" };
  }

  if ((action.kind === "nobleCut" || action.kind === "stormCut") && action.combo > LAST_COMBO) {
    return { name: "swingSpin" };
  }

  if (action.kind === "shot") {
    return { name: "iceShot", waitSeconds: SHOTS[action.combo].releasesAt };
  }

  return MOVE_CUES[action.kind];
}

function nameOf(action: Action): string {
  return "combo" in action ? `${action.kind} ${action.combo}` : action.kind;
}

/** A move seen for the first time this late is one that comes back, as the levitation after a roll. */
const RESUMED_SECONDS = 0.6;

/**
 * Hears when a body starts a move. It looks at the body and not at the events, because the page
 * moves its own person at once, and the events only come back from the server later.
 */
export class MoveEar {
  private name = "free";
  private seconds = 0;

  hear({ action, actionSeconds }: Pick<HeardBody, "action" | "actionSeconds">): Cue | null {
    const name = nameOf(action);
    const isNew = name !== this.name || actionSeconds < this.seconds - RESTART_SECONDS;

    this.name = name;
    this.seconds = actionSeconds;

    if (!isNew || actionSeconds > RESUMED_SECONDS) {
      return null;
    }

    const cue = cueOf(action);

    return cue?.waitSeconds === undefined
      ? cue
      : { ...cue, waitSeconds: Math.max(cue.waitSeconds - actionSeconds, 0) };
  }
}
