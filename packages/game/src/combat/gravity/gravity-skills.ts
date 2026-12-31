import type { ArrowKind } from "../bow/arrow-kinds";

/** The numbers of every move of the gravity mage, in seconds and meters. */

/** The wand throws them for as long as the button is held, and he walks meanwhile. */
export const ARCANE_SHOT = { seconds: 0.35, releasesAt: 0.1, restsAt: 0.24 } as const;

/** The spell of each throw of the combo. */
export const ARCANE_SHOTS = [
  "arcaneBolt",
  "arcaneBolt",
  "strongArcaneBolt",
] as const satisfies readonly ArrowKind[];

/** Somebody floats for as long as the button is held. */
export const LEVITATION = {
  /** From the skin of who he may lift. */
  sight: 10,
  liftsAt: 0.12,
  risesFor: 0.32,
  height: 2.2,
  /** A quick press still lifts before it throws. */
  leastSeconds: 0.6,
  mostSeconds: 4,
  seconds: 4.5,
  /** How far from his feet it may fall. */
  farthest: 12,
  /** He walks slowly meanwhile. */
  metersPerSecond: 3,
  wait: 7,
} as const;

/** While somebody floats, the attack hits the ground with them. */
export const SLAM = { most: 3, fallsFor: 0.14, seconds: 0.46, reach: 0.9, damage: 20 } as const;

/** The end of the levitation. What was floating flies, and hurts where it falls. */
export const HURL = {
  releasesAt: 0.06,
  restsAt: 0.18,
  seconds: 0.34,
  /** The time in the air: a little, and more for each meter. */
  flightSeconds: 0.24,
  secondsPerMeter: 0.022,
  arcMeters: 1.1,
  reach: 2.8,
  /** Who is this close to where a stone falls takes all of it. */
  coreRadius: 0.9,
  impactDamage: 45,
  aroundDamage: 35,
  /** A barrel blows up: it goes farther, and everybody there takes all of it. */
  barrelReach: 4,
} as const;

/** A wave from the wand that throws everybody away. */
export const REPULSION = {
  landsAt: 0.16,
  restsAt: 0.32,
  seconds: 0.5,
  reach: 6,
  damage: 35,
  /** Who hits a wall on the way. */
  wallDamage: 25,
  wait: 8,
} as const;

/** The barrier goes with him, and he fights behind it. */
export const ARCANE_MIRROR = {
  restsAt: 0.16,
  seconds: 0.3,
  lastsFor: 3,
  /** It catches what falls this close to him. */
  reach: 3,
  /** The barrier has no room for more. */
  most: 16,
  wait: 12,
} as const;

/** All that the barrier caught leaves at once, like a fan. */
export const MIRROR_RETURN = {
  releasesAt: 0.12,
  restsAt: 0.24,
  seconds: 0.42,
  /** Between one and the next, in radians. */
  spread: 0.06,
  returnedShare: 2,
} as const;

/** The wand goes up, everybody around floats, and he still chooses where they fall. */
export const COLLAPSE = {
  liftsAt: 0.55,
  risesFor: 0.6,
  height: 3,
  /** From here on, the attack closes the hand sooner. */
  readyAt: 1.15,
  closesAt: 2.4,
  seconds: 2.8,
  reach: 10,
  farthest: 12,
  damageToFill: 160,
} as const;

/** The hand closes, and everything falls on the same place. */
export const CRUSH = {
  landsAt: 0.26,
  restsAt: 0.6,
  seconds: 0.9,
  reach: 4,
  damage: 150,
} as const;

/** What the weight of the world does to who has lost it. */
export const GRAVITY = {
  /** Everybody hurts who floats this much more. */
  weakShare: 1.4,
  /** A boss is too heavy to float, but it stays weak for this long after he lets go. */
  bossWeakSeconds: 1,
  /** The steps between two gifts of power, for each enemy that he holds. */
  stepsPerPower: 5,
} as const;
