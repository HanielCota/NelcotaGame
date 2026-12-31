import type { GroundPoint } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { burstAt } from "./burst";

const SPREADS_FOR = 0.6;
const LASTS = 10;

/** The ground turned into sheets, and everybody on it sinks in them. */
export const PAPER_OCEAN = {
  reach: 20,
  /** The first explosion waits for the sheets to get to the border. */
  spreadsFor: SPREADS_FOR,
  secondsPerBlast: 0.2,
  blasts: 50,
  damage: 10,
  lastDamage: 200,
  /** Counted from when it opens. */
  closesAt: SPREADS_FOR + LASTS,
} as const;

const FIRST_STEP = stepsIn(PAPER_OCEAN.spreadsFor);
const EVERY_STEPS = stepsIn(PAPER_OCEAN.secondsPerBlast);
const LAST_STEP = stepsIn(PAPER_OCEAN.closesAt);

export interface PaperOcean extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly steps: number;
}

/** Null when it is over. */
export function stepOcean(before: PaperOcean): PaperOcean | null {
  return before.steps >= LAST_STEP ? null : { ...before, steps: before.steps + 1 };
}

/** The names of who is sinking in it now. */
export function sinkingIn(ocean: PaperOcean, foes: readonly Foe[]): string[] {
  return foes.filter((foe) => gapTo(ocean, foe) <= PAPER_OCEAN.reach).map(({ id }) => id);
}

export function isClosingOcean({ steps }: PaperOcean): boolean {
  return steps === LAST_STEP;
}

/** The small explosions all over it, or the last one of all. */
export function landOcean(ocean: PaperOcean, foes: readonly Foe[]): Strike | null {
  const { reach, damage, lastDamage } = PAPER_OCEAN;

  if (isClosingOcean(ocean)) {
    return burstAt(ocean, { kind: "oceanEnd", reach, damage: lastDamage }, foes);
  }

  const since = ocean.steps - FIRST_STEP;

  return since >= 0 && since % EVERY_STEPS === 0
    ? burstAt(ocean, { kind: "oceanBlast", reach, damage }, foes)
    : null;
}
