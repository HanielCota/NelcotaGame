import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import { stepsIn } from "../../time";

/** A nut that waits on the ground for somebody. */
export const MINE = {
  /** It does nothing before this, so nobody lands on it by surprise. */
  armsAfter: 0.9,
  /** Who comes this close lights it. */
  sense: 1.6,
  /** From the light to the blast. */
  fuseSeconds: 0.6,
  radius: 2.1,
  /** Compared with the damage of who left it. */
  share: 0.9,
  /** Nobody came: it lights by itself. */
  lasts: 9,
} as const;

export interface Mine extends GroundPoint {
  readonly id: string;
  /** Who left it. */
  readonly foe: string;
  /** Since it touched the ground. */
  readonly steps: number;
  /** Since somebody lit it, or null. */
  readonly fuseSteps: number | null;
}

/** If it blows up in this step. */
export function isBlowing({ fuseSteps }: Mine): boolean {
  return fuseSteps !== null && fuseSteps >= stepsIn(MINE.fuseSeconds);
}

/** One step of the wait of a mine. */
export function stepMine(mine: Mine, preys: readonly GroundPoint[]): Mine {
  const steps = mine.steps + 1;

  if (mine.fuseSteps !== null) {
    return { ...mine, steps, fuseSteps: mine.fuseSteps + 1 };
  }

  const isArmed = steps >= stepsIn(MINE.armsAfter);
  const isLit =
    steps >= stepsIn(MINE.lasts) ||
    (isArmed && preys.some((prey) => metersBetween(mine, prey) <= MINE.sense));

  return { ...mine, steps, fuseSteps: isLit ? 0 : null };
}
