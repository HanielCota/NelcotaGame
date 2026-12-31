/** The numbers of the swordsman of the leaves, in seconds and meters. */

/** Four cuts, and the last one is the strongest. */
export const NOBLE_CUTS = [
  {
    seconds: 0.36,
    landsAt: 0.12,
    restsAt: 0.24,
    reach: 2.5,
    halfArc: 1.3,
    damage: 12,
    stride: 0.35,
  },
  {
    seconds: 0.36,
    landsAt: 0.12,
    restsAt: 0.24,
    reach: 2.5,
    halfArc: 1.3,
    damage: 14,
    stride: 0.35,
  },
  {
    seconds: 0.38,
    landsAt: 0.13,
    restsAt: 0.26,
    reach: 2.5,
    halfArc: 1.3,
    damage: 16,
    stride: 0.4,
  },
  {
    seconds: 0.6,
    landsAt: 0.24,
    restsAt: 0.44,
    reach: 3,
    halfArc: Math.PI,
    damage: 24,
    stride: 0.8,
  },
] as const;

export type NobleStep = 0 | 1 | 2 | 3;

/** One thin ray leaves two fingers, and goes through everybody. */
export const WHITE_RAY = { seconds: 0.56, releasesAt: 0.22, restsAt: 0.36, wait: 5 } as const;

/** Six bars of light close around a place. A boss is only slow inside them. */
export const LIGHT_PRISON = {
  seconds: 0.62,
  closesAt: 0.3,
  restsAt: 0.42,
  farthest: 12,
  reach: 1.8,
  damage: 10,
  holdsFor: 3,
  wait: 10,
} as const;

/** So fast that only the trail is seen. Each charge comes back on its own. */
export const FLASH_STEP = {
  seconds: 0.26,
  leavesAt: 0.03,
  arrivesAt: 0.15,
  meters: 8,
  /** Closer than this there is nowhere to go. */
  leastMeters: 1.5,
  charges: 3,
  secondsPerCharge: 4,
} as const;

/** The blade becomes a thousand leaves, and the leaves become the blade again. */
export const LEAF_RELEASE = { seconds: 0.7, changesAt: 0.4, restsAt: 0.55 } as const;
export const REBUILD = { seconds: 0.6, changesAt: 0.34, restsAt: 0.46 } as const;

/** Before the form may change again. */
export const FORM_WAIT = 2;

/** What each wave of leaves or of swords leaves behind: the common attack of who holds no blade. */
export const LEAF_WAVE = { seconds: 0.42, releasesAt: 0.14, restsAt: 0.3 } as const;

/** The leaves follow the pointer until somebody calls them back. */
export const LEAF_CONTROL = {
  /** It may already be called back, or give its place to another move. */
  readyAt: 0.2,
  farthest: 14,
  /** How fast the leaves glide to the pointer. */
  metersPerSecond: 15,
  walk: 3.6,
  secondsPerBeat: 0.2,
  reach: 2,
  damage: 7,
  /** Of the bar that also pays for the rolls. */
  staminaPerSecond: 20,
} as const;

/** The same with a whole storm, which tires nobody. */
export const IMPERIAL_STORM = { reach: 3, damage: 15 } as const;

export const LEAF_RECALL = { seconds: 0.24 } as const;

/** All the leaves open at once, in blue. */
export const CELESTIAL_BLAST = {
  seconds: 0.7,
  burstsAt: 0.36,
  restsAt: 0.5,
  farthest: 12,
  reach: 5,
  damage: 65,
  wait: 8,
} as const;

/** The katana falls through a golden floor, and hundreds of swords come out of it. */
export const SUPREME_RELEASE = {
  seconds: 2,
  /** The katana touches the ground. */
  sinksAt: 0.45,
  /** The swords break into leaves, and the garden opens. */
  opensAt: 1.55,
  restsAt: 1.75,
  /** The damage that makes it ready. */
  powerToFill: 900,
} as const;

/** What the garden gives to who stands in it. */
export const GARDEN = {
  lasts: 25,
  damageShare: 1.4,
  speedShare: 1.35,
  waitShare: 0.5,
  takenShare: 0.7,
  /** The leaves stop what flies to him, and then need this long. */
  deflectEvery: 1,
} as const;

/** The leaves close around who is there, and cut until they open. */
export const EXTERMINATION = {
  seconds: 0.7,
  callsAt: 0.28,
  restsAt: 0.46,
  farthest: 13,
  /** Before the first cut. */
  closesFor: 0.3,
  reach: 2.6,
  pullReach: 4.5,
  metersPerSecond: 7,
  cuts: 10,
  secondsPerCut: 0.2,
  damage: 15,
  wait: 7,
} as const;

/** Behind the target before they see it, with two cuts. */
export const EXECUTION = {
  seconds: 0.72,
  leavesAt: 0.03,
  arrivesAt: 0.13,
  turnsAt: 0.13,
  cutsAt: [0.24, 0.42],
  restsAt: 0.52,
  farthest: 12,
  /** From the skin of the target to where he stops. */
  beyond: 0.9,
  reach: 2.4,
  damage: 40,
  wait: 3,
} as const;

/** A circle of swords stands around him, with one empty place in the middle. */
export const SWORD_ARENA = {
  seconds: 1.1,
  opensAt: 0.6,
  restsAt: 0.85,
  radius: 8,
  swords: 10,
  /** The transformation never ends sooner than this after it opens. */
  leastSeconds: 12,
} as const;

/** One of the swords of the arena in the hand, for one wide cut. */
export const CONJURED_SWORD = {
  seconds: 0.5,
  landsAt: 0.18,
  restsAt: 0.34,
  reach: 3.4,
  halfArc: 1.7,
  damage: 60,
  wait: 2.4,
} as const;

/** Four swords hold somebody. A boss is only slow. */
export const CRUCIFIXION = {
  seconds: 0.66,
  landsAt: 0.32,
  restsAt: 0.46,
  farthest: 14,
  reach: 1.8,
  damage: 60,
  holdsFor: 2,
  wait: 8,
} as const;

/** From one sword of the arena to another. */
export const SPIRIT_DANCE = { seconds: 0.28, leavesAt: 0.03, arrivesAt: 0.17, wait: 1.6 } as const;

/** Every sword flies to only one place, and the transformation is over. */
export const SENTENCE = {
  seconds: 1.7,
  startsAt: 0.45,
  swords: 9,
  secondsPerSword: 0.09,
  /** The katana is in his hand again. */
  endsAt: 1.35,
  restsAt: 1.4,
  farthest: 16,
  reach: 1.8,
  damage: 50,
} as const;

/** Everything becomes one white sword, two wings and a circle of light. */
export const EMPEROR = {
  seconds: 1.5,
  /** The wings open. */
  opensAt: 0.9,
  restsAt: 1.2,
  /** To choose where the last cut goes. After that it goes by itself. */
  lasts: 8,
  takenShare: 0.2,
} as const;

/** One cut in a straight line. */
export const FINAL_CUT = {
  seconds: 1.5,
  /** Until here it still turns to where he points. */
  aimsUntil: 0.45,
  landsAt: 0.62,
  /** The light goes away, and the katana is in his hand again. */
  endsAt: 1,
  restsAt: 1.1,
  meters: 25,
  halfWidth: 1.6,
  damage: 600,
  aroundReach: 8,
  aroundDamage: 300,
  bossShare: 1.2,
  stunSeconds: 3,
} as const;

/** What each stage leaves behind when he rolls. */
export const AFTER_IMAGE = { lasts: 3, wait: 8 } as const;
export const SPIRIT_WALL = { holds: 200, lasts: 4, wait: 12 } as const;
export const IMPERIAL_GUARD = { lasts: 2, wait: 8 } as const;

/** What the time without a wound gives him. */
export const PRIDE = {
  strongAfter: 3,
  damageShare: 1.1,
  quickAfter: 6,
  quickShare: 1.2,
  richAfter: 9,
  powerShare: 1.25,
  criticalAfter: 12,
  criticalShare: 2,
} as const;
