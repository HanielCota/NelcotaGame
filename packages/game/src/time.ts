export const STEPS_PER_SECOND = 60;
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;

/** The rules count steps, never seconds, so two computers always agree about when something is. */
export function stepsIn(seconds: number): number {
  return Math.round(seconds * STEPS_PER_SECOND);
}

/** Something that is happening. */
export interface Underway {
  /** Steps since it started. */
  readonly steps: number;
}
