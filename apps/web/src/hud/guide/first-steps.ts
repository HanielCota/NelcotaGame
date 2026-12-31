import type { MatchEvent } from "@nelcota/game";

/** What a new player learns, in this order, named after the buttons. The page has one text for each. */
export const STEPS = ["walk", "sprint", "hit", "dodge", "parry", "special", "leave"] as const;

export type StepName = (typeof STEPS)[number];

export interface Progress {
  readonly isWalking: boolean;
  readonly isSprinting: boolean;
  readonly isAtRanch: boolean;
  readonly events: readonly MatchEvent[];
}

type MoveKind = Extract<MatchEvent, { kind: "started" }>["move"];

/** Each hero has moves of their own behind the same buttons. The attack is learned when it hits. */
const STEP_OF_MOVE: Readonly<Record<MoveKind, StepName | null>> = {
  dodge: "dodge",

  parry: "parry",
  frostLeap: "parry",
  batCall: "parry",
  umbralStep: "parry",
  emberCloak: "parry",
  sheetDance: "parry",
  flashStep: "parry",
  execution: "parry",
  spiritDance: "parry",
  markJump: "parry",

  whirlwind: "special",
  dash: "special",
  arrowRain: "special",
  iceVolley: "special",
  axeThrow: "special",
  batPounce: "special",
  lunarSeal: "special",
  constellation: "special",
  hearthCall: "special",
  flameLane: "special",
  butterflyCall: "special",
  whiteBurial: "special",
  cloneCall: "special",
  bombThrow: "special",
  whiteRay: "special",
  leafControl: "special",
  conjuredCut: "special",
  lightPrison: "special",
  celestialBlast: "special",
  extermination: "special",
  crucifixion: "special",
  thunderTop: "special",
  stormExecution: "special",

  swing: null,
  shot: null,
  cleave: null,
  astralDart: null,
  spark: null,
  starThrow: null,
  nobleCut: null,
  leafVolley: null,
  stormCut: null,
  daggerThrow: null,

  // What only follows another move, and the strongest ones, which need more than a button.
  counter: null,
  detonation: null,
  paperSwarm: null,
  skySword: null,
  sunShot: null,
  nightfall: null,
  totalEclipse: null,
  meteorCall: null,
  oceanCall: null,
  leafRecall: null,
  leafRelease: null,
  leafRebuild: null,
  supremeRelease: null,
  swordArena: null,
  sentence: null,
  emperorRise: null,
  finalCut: null,
  topCall: null,
  stormReturn: null,
  ascension: null,
  judgement: null,
};

function stepOfEvent(event: MatchEvent, me: string): StepName | null {
  if (!("who" in event) || event.who !== me) {
    return null;
  }

  if (event.kind === "hit") {
    return "hit";
  }

  if (event.kind !== "started") {
    return null;
  }

  return STEP_OF_MOVE[event.move];
}

/** What somebody has just shown that they know, in any order. */
export function findLearned(
  { isWalking, isSprinting, isAtRanch, events }: Progress,
  me: string,
): StepName[] {
  return [
    ...(isWalking ? (["walk"] as const) : []),
    ...(isSprinting ? (["sprint"] as const) : []),
    ...(isAtRanch ? [] : (["leave"] as const)),
    ...events.map((event) => stepOfEvent(event, me)).filter((step) => step !== null),
  ];
}

/** The first thing that is still missing. Null when nothing is. */
export function findCurrentStep(
  steps: readonly StepName[],
  learned: ReadonlySet<StepName>,
): StepName | null {
  return steps.find((step) => !learned.has(step)) ?? null;
}
