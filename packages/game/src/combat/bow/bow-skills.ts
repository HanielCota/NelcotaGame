import type { HeroKind } from "../../players/hero";
import type { ComboStep } from "../skills";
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

/** Only the hunter shoots on the way, and pays or gains for it. The archer of the ice stops for each shot. */
export function canShootWalking(hero: HeroKind): boolean {
  return hero === "hunter";
}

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

/** For some seconds every shot is faster. It counts from the start of the gesture, so it is never lost. */
export const QUICK_SHOTS = {
  seconds: 0.45,
  shootsAt: 0.25,
  lasts: 5,
  /** How many times faster each shot is. */
  rate: 1.7,
  wait: 12,
} as const;

/** The moments of one shot, which are all closer together while the shots are quick. */
export function shotTimingOf(
  combo: ComboStep,
  isQuick: boolean,
): Pick<Shot, "seconds" | "releasesAt" | "restsAt"> {
  const { seconds, releasesAt, restsAt } = SHOTS[combo];
  const rate = isQuick ? QUICK_SHOTS.rate : 1;

  return { seconds: seconds / rate, releasesAt: releasesAt / rate, restsAt: restsAt / rate };
}
