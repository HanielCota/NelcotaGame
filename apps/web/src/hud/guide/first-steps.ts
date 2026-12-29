import type { MatchEvent } from "@nelcota/game";

/** What a new player learns, in this order. The page has one text for each. */
export const STEPS = ["walk", "hit", "dodge", "parry", "special", "leave"] as const;

export type StepName = (typeof STEPS)[number];

export interface Progress {
  readonly isWalking: boolean;
  readonly isAtRanch: boolean;
  readonly events: readonly MatchEvent[];
}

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

  switch (event.move) {
    case "dodge":
    case "parry":
      return event.move;
    case "whirlwind":
    case "dash":
      return "special";
    default:
      return null;
  }
}

/** What somebody has just shown that they know, in any order. */
export function findLearned({ isWalking, isAtRanch, events }: Progress, me: string): StepName[] {
  return [
    ...(isWalking ? (["walk"] as const) : []),
    ...(isAtRanch ? [] : (["leave"] as const)),
    ...events.map((event) => stepOfEvent(event, me)).filter((step) => step !== null),
  ];
}

/** The first thing that is still missing. Null when nothing is. */
export function findCurrentStep(learned: ReadonlySet<StepName>): StepName | null {
  return STEPS.find((step) => !learned.has(step)) ?? null;
}
