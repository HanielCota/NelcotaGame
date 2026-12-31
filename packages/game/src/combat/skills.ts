/** The numbers of every move, in seconds and meters. */

/** The moments of one move, counted from its start. Infinity for the ones that never come. */
export interface MoveTiming {
  /** Until the body is free again. */
  readonly seconds: number;
  /** From here on, a skill or a roll may take its place. A skill is never lost before it did its part. */
  readonly cutAt: number;
  /** From here on, walking ends it. */
  readonly restsAt: number;
  /** From here on, the next swing or shot may start. */
  readonly swingsAt: number;
}

export const DODGE = { seconds: 0.38, wait: 0.75 } as const;

export interface Swing {
  readonly seconds: number;
  /** When the blade reaches who is in front. */
  readonly landsAt: number;
  /** From here on, walking ends the swing, so nobody waits for a pose to finish. */
  readonly restsAt: number;
  readonly reach: number;
  /** Half of the opening of the cut, in radians. */
  readonly halfArc: number;
  readonly damage: number;
  /** The step that goes with the cut when nobody is near. */
  readonly stride: number;
}

/** One sword, the other sword, and both of them in a full turn. */
export const SWINGS = [
  {
    seconds: 0.34,
    landsAt: 0.12,
    restsAt: 0.22,
    reach: 2.3,
    halfArc: 1.25,
    damage: 12,
    stride: 0.31,
  },
  {
    seconds: 0.34,
    landsAt: 0.12,
    restsAt: 0.22,
    reach: 2.3,
    halfArc: 1.25,
    damage: 13,
    stride: 0.31,
  },
  {
    seconds: 0.56,
    landsAt: 0.22,
    restsAt: 0.4,
    reach: 2.8,
    halfArc: Math.PI,
    damage: 26,
    stride: 0.75,
  },
] as const satisfies Swing[];

export type ComboStep = 0 | 1 | 2;

/** After a swing, the next one continues the combo for this long. */
export const COMBO_SECONDS = 0.4;

/**
 * The gesture that calls the whirlwind: the blades turn and let it go. In every skill, walking or
 * swinging ends the gesture from `restsAt` on, as in a swing.
 */
export const WHIRLWIND = { seconds: 0.6, releasesAt: 0.26, restsAt: 0.38, wait: 7 } as const;

/** Runs through everybody, and the cut lands on all of them when it stops. */
export const DASH = {
  leavesAt: 0.12,
  stopsAt: 0.46,
  landsAt: 0.42,
  restsAt: 0.5,
  seconds: 0.68,
  meters: 6,
  halfWidth: 1.1,
  damage: 28,
  wait: 5,
} as const;

/** The blades rise, the sky answers, and they come down together with the giant one. */
export const SKY_SWORD = {
  callsAt: 0.42,
  /** When the giant sword touches the ground, counted from the gesture. */
  landsAt: 0.92,
  restsAt: 1.02,
  seconds: 1.2,
  farthest: 9,
  /** It has no wait. It is ready after blows with this much damage. */
  damageToFill: 160,
} as const;

/** Waits for a blow behind the blades. Too late, and the body stays open until the end. */
export const PARRY = {
  perfectSeconds: 0.14,
  windowSeconds: 0.35,
  seconds: 0.74,
  wait: 4,
  /** A guard that worked is ready almost at once. */
  waitAfterBlow: 0.8,
} as const;

/** The answer to a blow: through who gave it, cutting. */
export const COUNTER = {
  leavesAt: 0.08,
  cutsAt: 0.26,
  seconds: 0.5,
  /** From the skin of who gave the blow to where the run stops. */
  beyond: 1.1,
  halfWidth: 1.1,
  damage: 20,
  returnedShare: 1,
} as const;

/** After a perfect guard, the answer turns around and strikes again. */
export const FINISH = {
  turnsAt: 0.36,
  landsAt: 0.62,
  seconds: 0.95,
  reach: 3,
  damage: 30,
  returnedShare: 1.5,
} as const;
