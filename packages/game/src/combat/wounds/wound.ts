import { stepsIn } from "../../time";

/** What goes on hurting after the blow that opened it. */
interface Wound {
  readonly seconds: number;
  /** Between one drop and the next. */
  readonly secondsPerDrop: number;
}

/**
 * The steps of a wound that was opened again: it lasts as long as a new one, and does not add to the
 * one of before. The next drop falls when it was going to, so blows that come faster than the drops
 * do not hold them back.
 */
export function renewedWound(steps: number, { seconds, secondsPerDrop }: Wound): number {
  const dropSteps = stepsIn(secondsPerDrop);
  const beforeDrop = steps === 0 ? dropSteps - 1 : (steps - 1) % dropSteps;

  return stepsIn(seconds) - dropSteps + beforeDrop + 1;
}

/** If a drop falls in the step that comes now, and hurts. */
export function isDropping(steps: number, { secondsPerDrop }: Wound): boolean {
  return steps > 0 && (steps - 1) % stepsIn(secondsPerDrop) === 0;
}
