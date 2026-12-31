import type { ArrowKind } from "../bow/arrow-kinds";

/** The numbers of every move of the bonfire mage, in seconds and meters. */

/** The staff throws them for as long as the button is held, and she walks meanwhile. */
export const SPARK = { seconds: 0.4, releasesAt: 0.12, restsAt: 0.28 } as const;

/** The spark of each throw of the combo. Only the last one sets somebody on fire. */
export const SPARKS = ["spark", "spark", "strongSpark"] as const satisfies readonly ArrowKind[];

/** The staff touches the ground, and a hearth lights up where she points. */
export const HEARTH_CALL = {
  callsAt: 0.2,
  restsAt: 0.36,
  seconds: 0.55,
  farthest: 10,
  wait: 12,
} as const;

/** A tongue of fire that runs along the ground, away from her. */
export const FLAME_LANE = {
  landsAt: 0.22,
  restsAt: 0.4,
  seconds: 0.55,
  meters: 9,
  halfWidth: 1,
  damage: 24,
  /** For who was already burning. */
  damageOnFire: 36,
  wait: 6,
} as const;

/** Embers that cover her and the friends around her, and take the blows in their place. */
export const EMBER_CLOAK = {
  opensAt: 0.16,
  restsAt: 0.3,
  seconds: 0.5,
  reach: 6,
  /** The damage that it takes from each person. */
  holds: 25,
  lasts: 4,
  wait: 12,
} as const;

/** The staff rises, and the sky answers with a rock of lava. */
export const METEOR_CALL = {
  callsAt: 0.4,
  restsAt: 0.75,
  seconds: 0.9,
  farthest: 12,
  /** It has no wait. Blows, and the health that she gives or protects, make it ready. */
  powerToFill: 400,
} as const;

/** How much of the health that she gives or protects goes to the meteor. */
export const POWER_OF_CARE = 0.5;
