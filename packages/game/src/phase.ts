/** A match goes through them in order. Each one changes the scenery or the whole map, and is harder. */
export const PHASES = [1, 2, 3, 4, 5] as const;

export type Phase = (typeof PHASES)[number];

/** Time to celebrate before the next phase takes everybody back to the ranch. */
export const PHASE_REST_SECONDS = 8;

/** After everybody falls, how long they see it before the phase starts again. */
export const PHASE_LOST_SECONDS = 4;

/** After the last king falls, how long everybody sees it before the results come. */
export const VICTORY_REST_SECONDS = 4;

/** Null after the last one. */
export function nextPhase(phase: Phase): Phase | null {
  return PHASES.find((other) => other > phase) ?? null;
}
