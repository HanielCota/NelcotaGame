/** The numbers of every move of the bow, in seconds and meters. */

interface Shot {
  readonly seconds: number;
  /** When the arrow leaves the string. */
  readonly releasesAt: number;
  /** From here on, walking ends the move, as in a swing. */
  readonly restsAt: number;
}

/** Two quick arrows, and then one that is drawn for longer. */
export const SHOTS = [
  { seconds: 0.42, releasesAt: 0.16, restsAt: 0.3 },
  { seconds: 0.42, releasesAt: 0.16, restsAt: 0.3 },
  { seconds: 0.7, releasesAt: 0.34, restsAt: 0.5 },
] as const satisfies Shot[];

/** Who plants the feet shoots straight and hard. */
export const STEADY_SHOT = { damageShare: 1.2 } as const;

/** Who walks while shooting loses a little of both. */
export const WALKING_SHOT = {
  metersPerSecond: 3.4,
  damageShare: 0.8,
  /** How far the arrow leaves its way, to each side, in radians. */
  spread: 0.1,
} as const;

/** Many arrows go up together, and come down on a place. */
export const RAIN_SHOT = {
  seconds: 0.9,
  releasesAt: 0.42,
  restsAt: 0.62,
  farthest: 10,
  wait: 11,
} as const;

/** One arrow with all the gathered power. Like the sword of the sky, it has no wait. */
export const SUN_SHOT = { seconds: 0.7, releasesAt: 0.34, restsAt: 0.56 } as const;
