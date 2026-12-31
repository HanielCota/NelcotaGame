import type { GroundPoint } from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import { SUN_SLAB_RADIUS } from "../map/stone-circle";
import type { Phase } from "../phase";

/** Who fell is born again on the sun of the floor where the last fight happens. */
export const ALTAR = {
  radius: SUN_SLAB_RADIUS,
  /** How long a friend stays on it, without being hurt, to bring somebody back. */
  vigilSeconds: 5,
  /** Of everybody together, whoever falls. */
  rebirthsPerPhase: 3,
  /** Nothing hurts who has just come back, because the last boss may be right there. */
  safeSeconds: 2,
} as const;

export function altarOf(phase: Phase): GroundPoint {
  const { x, z } = landOf(phase).arena;

  return { x, z };
}

/** What everybody knows about who may still come back in this phase. */
export interface Hope {
  readonly rebirthsLeft: number;
  /** For how many steps somebody has been on the altar for who fell. 0 when nobody is. */
  readonly vigilSteps: number;
  /** Nobody is left to help, and the phase is about to start again. */
  readonly isLost: boolean;
  /** How many times this phase was lost. */
  readonly losses: number;
}
