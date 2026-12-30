import type { ArrowKind } from "./arrows";

/** The numbers of every move of the bow, in seconds and meters. */

interface Shot {
  readonly seconds: number;
  /** When the arrow leaves the string. */
  readonly releasesAt: number;
  /** From here on, walking ends the move, as in a swing. */
  readonly restsAt: number;
  readonly arrow: ArrowKind;
}

/** Two quick arrows, and then one that is drawn for longer. */
export const SHOTS = [
  { seconds: 0.42, releasesAt: 0.16, restsAt: 0.3, arrow: "arrow" },
  { seconds: 0.42, releasesAt: 0.16, restsAt: 0.3, arrow: "arrow" },
  { seconds: 0.7, releasesAt: 0.34, restsAt: 0.5, arrow: "strongArrow" },
] as const satisfies Shot[];

/** Many arrows go up together, and come down on a place. */
export const RAIN_SHOT = {
  seconds: 0.9,
  releasesAt: 0.42,
  restsAt: 0.62,
  farthest: 10,
  wait: 8,
} as const;

/** A jump away from who came too close, with an arrow on the way. */
export const LEAP_SHOT = {
  seconds: 0.72,
  leavesAt: 0.08,
  releasesAt: 0.3,
  landsAt: 0.52,
  restsAt: 0.56,
  meters: 4.5,
  /** Nothing hurts while the body is in the air. */
  safeSeconds: 0.46,
  wait: 5,
} as const;

/** One arrow with all the gathered power. Like the sword of the sky, it has no wait. */
export const SUN_SHOT = { seconds: 0.7, releasesAt: 0.34, restsAt: 0.56 } as const;

/** Holds a blow with the bow, and then pushes away who gave it. */
export const BLOCK = {
  perfectSeconds: 0.2,
  windowSeconds: 0.4,
  pushesAt: 0.42,
  seconds: 0.6,
  wait: 4,
  /** A guard that worked is ready almost at once. */
  waitAfterBlow: 0.8,
  reach: 2.4,
  damage: 22,
  perfectDamage: 48,
  returnedShare: 1,
  perfectReturnedShare: 1.5,
} as const;
