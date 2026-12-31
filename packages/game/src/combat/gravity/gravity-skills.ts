import type { ArrowKind } from "../bow/arrow-kinds";

/** The numbers of every move of the gravity mage, in seconds and meters. */

/** The wand throws them for as long as the button is held, and he walks meanwhile. */
export const ARCANE_SHOT = { seconds: 0.3, releasesAt: 0.08, restsAt: 0.2 } as const;

/** The spell of each throw of the combo. */
export const ARCANE_SHOTS = [
  "arcaneBolt",
  "arcaneBolt",
  "strongArcaneBolt",
] as const satisfies readonly ArrowKind[];

/** One press lifts somebody, who goes where he points until the next attack throws them. */
export const LEVITATION = {
  /** From the skin of who he may lift. */
  sight: 14,
  risesFor: 0.35,
  /** From here on he may throw it, or let it go. */
  readyAt: 0.22,
  height: 1.5,
  /** How close and how far from his feet it may be. */
  nearest: 2.2,
  farthest: 13,
  /** He runs as if his hands were empty. */
  metersPerSecond: 5.6,
  mostSeconds: 8,
  /** It counts from when his hand is empty again. */
  wait: 3,
} as const;

/** A boss also floats, but lower, slower and for less time. */
export const BOSS_LEVITATION = { height: 1, mostSeconds: 4, wait: 6 } as const;

/** How what floats goes after the pointer: a share of the way each second, up to a speed. */
export const GLIDE = {
  light: { pace: 13, metersPerSecond: 24 },
  boss: { pace: 7, metersPerSecond: 13 },
} as const;

/** Who is hit by the one that floats, when it passes fast enough. */
export const BUMP = {
  leastMetersPerSecond: 4,
  /** From one body to the other. */
  reach: 0.35,
  damage: 20,
  /** The same one is not hit again before this. */
  againAfter: 0.5,
} as const;

/** The end of the levitation. What was floating flies far away, and hurts everybody on its way. */
export const HURL = {
  releasesAt: 0.05,
  restsAt: 0.16,
  seconds: 0.34,
  meters: 14,
  bossMeters: 9,
  metersPerSecond: 27,
  leastFlightSeconds: 0.16,
  arcMeters: 0.7,
  /** For who is on the way. */
  passDamage: 45,
  /** Around the place where it falls. */
  reach: 3.2,
  aroundDamage: 50,
  thrownDamage: 80,
  bossDamage: 160,
  /** More, for who is thrown at a wall. */
  wallDamage: 50,
  /** A barrel blows up: it goes farther, and everybody there takes all of it. */
  barrelReach: 4.6,
} as const;

/** A wave from the wand that throws everybody away. */
export const REPULSION = {
  landsAt: 0.1,
  restsAt: 0.22,
  seconds: 0.4,
  reach: 7,
  damage: 50,
  /** Who hits a wall on the way. */
  wallDamage: 40,
  wait: 6,
} as const;

/** The barrier goes with him, and each blow that touches it goes back to who gave it. */
export const ARCANE_MIRROR = {
  restsAt: 0.12,
  seconds: 0.26,
  lastsFor: 3,
  /** It also stops what falls this close to him. */
  reach: 3,
  returnedShare: 2,
  wait: 9,
} as const;

/** Everybody around floats and goes where he points, until he closes the hand. */
export const COLLAPSE = {
  liftsAt: 0.35,
  risesFor: 0.45,
  height: 2.4,
  /** From here on, the attack closes the hand. */
  readyAt: 0.75,
  closesAt: 4,
  seconds: 4.4,
  reach: 11,
  farthest: 13,
  metersPerSecond: 3.6,
  damageToFill: 400,
} as const;

/** The hand closes, and everything falls on the same place. */
export const CRUSH = {
  landsAt: 0.2,
  restsAt: 0.45,
  seconds: 0.8,
  reach: 5,
  damage: 180,
} as const;

/** What the weight of the world does to who has lost it. */
export const GRAVITY = {
  /** Everybody hurts who floats this much more. */
  weakShare: 1.3,
  /** A boss stays weak for this long after he lets go, and nobody lifts it again meanwhile. */
  bossWeakSeconds: 3,
  /** The steps between two gifts of power, for each enemy that he holds. */
  stepsPerPower: 5,
} as const;
