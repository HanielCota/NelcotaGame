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

/** Each hero has a move of their own behind the same button. */
const STEP_OF_MOVE: Partial<Record<MoveKind, StepName>> = {
  dodge: "dodge",
  parry: "parry",
  frostLeap: "parry",
  whirlwind: "special",
  arrowRain: "special",
  dash: "special",
  iceVolley: "special",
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

  return STEP_OF_MOVE[event.move] ?? null;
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
