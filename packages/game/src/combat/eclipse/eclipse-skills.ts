import type { ArrowKind } from "../bow/arrow-kinds";

/** The numbers of every move of the eclipse mage, in seconds and meters. */

/** The scepter throws them for as long as the button is held, and she walks meanwhile. */
export const DART = { seconds: 0.35, releasesAt: 0.1, restsAt: 0.24 } as const;

/** The dart of each throw of the combo. */
export const DARTS = [
  "astralDart",
  "astralDart",
  "strongDart",
] as const satisfies readonly ArrowKind[];

/** The end of the scepter touches the ground, and the seal opens where she points. */
export const SEAL_CALL = {
  callsAt: 0.14,
  restsAt: 0.3,
  seconds: 0.5,
  farthest: 10,
  wait: 8,
} as const;

/** Five black fires that turn around the scepter, and leave one after the other. */
export const CONSTELLATION = {
  startsAt: 0.24,
  secondsPerCrystal: 0.08,
  crystals: 5,
  /** Between one crystal and the next, in radians, when nobody has a seal to follow. */
  spread: 0.09,
  /** To each side, in radians, for the ones that open before they follow somebody. */
  opening: 0.3,
  /** They only follow who is closer than this, in meters. */
  sight: 12,
  restsAt: 0.62,
  seconds: 0.8,
  wait: 6,
} as const;

/** A slide out of danger, which leaves a hole behind. Only its beginning protects. */
export const UMBRAL_STEP = {
  slidesFor: 0.25,
  safeSeconds: 0.18,
  restsAt: 0.27,
  seconds: 0.42,
  meters: 4.6,
  wait: 5,
} as const;

/**
 * The black sun of the open hand. Until `firesAt` she still aims, and then the beam only goes to
 * where she looked. The seals that it touched break together at the end.
 */
export const TOTAL_ECLIPSE = {
  /** The scepter is in the ground, and the black sun starts to grow. */
  growsAt: 0.35,
  firesAt: 0.8,
  pulses: 6,
  secondsPerPulse: 0.2,
  implodesAt: 2,
  seconds: 2.3,
  /** From the body to the black sun, which is where the beam starts. */
  handMeters: 1.1,
  meters: 16,
  halfWidth: 1.3,
  damage: 22,
  /** What each broken seal does, once. */
  burstDamage: 70,
  /** Time makes it ready, and not the blows. */
  rechargeSeconds: 45,
} as const;
