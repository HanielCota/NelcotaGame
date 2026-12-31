import type { GroundPoint } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import type { Foe } from "../../foe";
import type { Strike } from "../../strikes";
import { burstAt } from "./burst";

/** The sheets around somebody, from when they leave his hands. */
export const COCOON = {
  closesAt: 0.35,
  /** Counted from when it closes. */
  holdsFor: 3,
  damage: 100,
  /** Who is beside it takes the explosion too. */
  reach: 2,
} as const;

const CLOSING_STEP = stepsIn(COCOON.closesAt);
const BURSTING_STEP = stepsIn(COCOON.closesAt + COCOON.holdsFor);

export interface Cocoon extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly steps: number;
  /** Null when the sheets closed on nobody. */
  readonly foe: string | null;
}

/** Null when it is over. */
export function stepCocoon(before: Cocoon, foes: readonly Foe[]): Cocoon | null {
  const steps = before.steps + 1;
  const foe = foes.find(({ id }) => id === before.foe);

  if (steps > BURSTING_STEP) {
    return null;
  }

  if (foe !== undefined) {
    return { ...before, steps, x: foe.x, z: foe.z };
  }

  // With nobody inside there is nothing to hold, so it blows up right away.
  return { ...before, foe: null, steps: steps > CLOSING_STEP ? BURSTING_STEP : steps };
}

/** If it closes in this step, and starts to hold who is inside. */
export function isClosing({ steps }: Cocoon): boolean {
  return steps === CLOSING_STEP;
}

export function landCocoon(cocoon: Cocoon, foes: readonly Foe[]): Strike | null {
  return cocoon.steps === BURSTING_STEP
    ? burstAt(cocoon, { kind: "burialBurst", ...COCOON }, foes)
    : null;
}
