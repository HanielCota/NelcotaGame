import { ENEMY_LIFE } from "../enemies/enemy";
import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { HEART } from "../map/lands/heart/heart";
import { nextPhase, type Phase } from "../phase";
import { STEPS_PER_SECOND, stepsIn } from "../time";
import { CHESTNUT_PHASES } from "./chestnuts";

/**
 * What happens in the last phase, in order: the chestnuts go into the altar, he wakes up, the fight,
 * his seed waits for somebody to plant it, and the tree grows.
 */
export const FINALE_STAGES = ["altar", "waking", "fight", "seed", "bloom"] as const;

export type FinaleStage = (typeof FINALE_STAGES)[number];

/** Null, in what everybody sees, in the phases that have nothing of this. */
export interface Finale {
  readonly stage: FinaleStage;
  /** Since the stage started. On the altar, since somebody came to it. */
  readonly steps: number;
}

export const FINALE = {
  /** Who gets this close to the middle of the altar uses it. */
  altarReach: 2.6,
  /** From one chestnut to the next. */
  fitSeconds: 1.1,
  /** The fifth light stays for a moment before the dark. */
  litSeconds: 1.4,
  /** All of this is before he can hurt or be hurt. */
  wakingSeconds: ENEMY_LIFE.rising,
  /** He shrinks, and the seed flies to the altar. Nobody plants it before that. */
  shrinkSeconds: 3.2,
  /** After this long the seed plants itself, for who cannot get to it. */
  seedSeconds: 16,
  bloomSeconds: 10,
  trunkRadius: 0.95,
} as const;

/** Where the chestnuts go in, and where the tree grows. */
export const FINALE_ALTAR: GroundPoint = HEART.places.crossroads;

const NEXT: Readonly<Record<FinaleStage, FinaleStage>> = {
  altar: "waking",
  waking: "fight",
  fight: "seed",
  seed: "bloom",
  bloom: "bloom",
};

/** Who already lost this fight finds the chestnuts in their places, and goes straight to it. */
export function startFinale(phase: Phase, losses: number): Finale | null {
  if (nextPhase(phase) !== null) {
    return null;
  }

  return { stage: losses > 0 ? "waking" : "altar", steps: 0 };
}

/** How many chestnuts are in the altar. */
export function countFitted({ stage, steps }: Finale): number {
  if (stage !== "altar") {
    return CHESTNUT_PHASES.length;
  }

  return Math.min(Math.floor(steps / stepsIn(FINALE.fitSeconds)), CHESTNUT_PHASES.length);
}

/** What the last phase needs to know of the match in one step. */
export interface FinaleSight {
  /** On their feet. */
  readonly people: readonly GroundPoint[];
  readonly isBossDefeated: boolean;
}

function isStageOver({ stage, steps }: Finale, isUsed: boolean): boolean {
  switch (stage) {
    case "altar":
      return steps >= stepsIn(FINALE.fitSeconds * CHESTNUT_PHASES.length + FINALE.litSeconds);
    case "waking":
      return steps >= stepsIn(FINALE.wakingSeconds);
    case "seed":
      return (
        steps >= stepsIn(FINALE.seedSeconds) || (isUsed && steps >= stepsIn(FINALE.shrinkSeconds))
      );
    case "fight":
    case "bloom":
      return false;
  }
}

/** One step of the last phase. Nobody presses anything: who gets to the altar uses it. */
export function stepFinale(before: Finale, { people, isBossDefeated }: FinaleSight): Finale {
  const { stage, steps } = before;

  if (isBossDefeated && stage !== "seed" && stage !== "bloom") {
    return { stage: "seed", steps: 0 };
  }

  const isUsed = people.some((one) => metersBetween(one, FINALE_ALTAR) <= FINALE.altarReach);

  // Before the first person arrives, no time passes on the altar.
  if (stage === "altar" && steps === 0 && !isUsed) {
    return before;
  }

  const after = { stage, steps: steps + 1 };

  return isStageOver(after, isUsed) ? { stage: NEXT[stage], steps: 0 } : after;
}

/** The tree is there, and everybody already saw it. */
export function isFinaleOver({ stage, steps }: Finale): boolean {
  return stage === "bloom" && steps >= FINALE.bloomSeconds * STEPS_PER_SECOND;
}
