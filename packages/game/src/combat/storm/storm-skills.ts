/** The numbers of the runner of the storm, in seconds and meters. */

/** Four cuts, and the last one leaves a mark on who takes it. */
export const STORM_CUTS = [
  { seconds: 0.28, landsAt: 0.09, restsAt: 0.18, reach: 2, halfArc: 1.2, damage: 10, stride: 0.4 },
  { seconds: 0.28, landsAt: 0.09, restsAt: 0.18, reach: 2, halfArc: 1.2, damage: 12, stride: 0.4 },
  { seconds: 0.3, landsAt: 0.1, restsAt: 0.2, reach: 2, halfArc: 1.2, damage: 15, stride: 0.4 },
  {
    seconds: 0.46,
    landsAt: 0.18,
    restsAt: 0.32,
    reach: 2.4,
    halfArc: 1.6,
    damage: 25,
    stride: 0.8,
  },
] as const;

export type StormStep = 0 | 1 | 2 | 3;

/** A dagger that marks who it hits, or the place where it stops. */
export const MARKED_DAGGER = {
  seconds: 0.34,
  releasesAt: 0.1,
  restsAt: 0.2,
  charges: 5,
  secondsPerCharge: 3,
} as const;

/** What a dagger leaves behind. The oldest one goes away when there are too many. */
export const MARK = { lasts: 30, most: 5, mostAscended: 10 } as const;

/** A spinning top of thunder, which grows in the hand while the button waits. */
export const THUNDER_TOP = {
  seconds: 0.5,
  landsAt: 0.16,
  restsAt: 0.34,
  meters: 5,
  halfWidth: 1.1,
  wait: 7,
  /** It leaves by itself when he holds it for longer than this. */
  longest: 4,
  /** The strongest one that is ready is the one that leaves. */
  stages: [
    { after: 0, damage: 85, push: 4, reach: 0 },
    { after: 1, damage: 115, push: 16, reach: 0 },
    { after: 2, damage: 150, push: 16, reach: 4 },
  ],
  /** For who jumped with it in the hand, and strikes before this many seconds. */
  jumpShare: 1.5,
  jumpSeconds: 1.2,
} as const;

/** From where he is to a mark, faster than the eye. */
export const MARK_JUMP = {
  seconds: 0.2,
  leavesAt: 0.02,
  arrivesAt: 0.08,
  restsAt: 0.12,
  /** From the skin of who has the mark to where he stops, behind them. */
  beyond: 0.8,
  reach: 1.8,
  damage: 35,
  wait: 0.4,
} as const;

/** One cut in each enemy that has a mark, and a burst in the last one. */
export const STORM_EXECUTION = {
  startsAt: 0.12,
  secondsPerCut: 0.12,
  damage: 55,
  burstDamage: 60,
  burstReach: 3.5,
  farthest: 25,
  mostTargets: 5,
  wait: 12,
} as const;

/** A roll soon after a jump takes him back to where the jump started. */
export const STORM_RETURN = {
  seconds: 0.24,
  arrivesAt: 0.08,
  /** After the jump, for how long the way back stays open. */
  openFor: 3,
  reach: 3,
  damage: 40,
  wait: 6,
} as const;

/** What each jump gives, one more at a time. */
export const DIVINE_SPEED = {
  lasts: 5,
  most: 5,
  walkShare: 1.1,
  attackShare: 1.2,
  damageShare: 1.25,
  waitShare: 0.7,
  tripleShare: 3,
} as const;

/** White hair, golden eyes and no wait between the jumps. */
export const ASCENSION = {
  seconds: 1.2,
  opensAt: 0.8,
  restsAt: 1,
  lasts: 20,
  speedShare: 1.5,
  damageShare: 1.4,
  takenShare: 0.6,
  /** Of the damage that he causes, which comes back as health. */
  drinksShare: 0.15,
  /** The damage that makes it ready. */
  powerToFill: 4000,
} as const;

/** Two golden copies of each cut. */
export const THOUSAND_CUTS = { copies: 2, damageShare: 0.35 } as const;

export const DAGGER_FAN = { daggers: 7, spread: 0.9, damage: 30 } as const;

export const GREAT_TOP = { damage: 250, reach: 6 } as const;

/** The jumps have no wait, but only one of them bursts in this many seconds. */
export const ABSOLUTE_JUMP = { damage: 50, reach: 3, burstWait: 0.8 } as const;

export const MASSACRE = { cuts: 12, damage: 40, secondsPerCut: 0.09 } as const;

/** Every blow misses him, and who gave it takes one. */
export const UNTOUCHABLE = { lasts: 2, damage: 40, wait: 6 } as const;

/** Thirty daggers fall, he cuts from one to the other, and then falls with them. */
export const JUDGEMENT = {
  seconds: 2.6,
  daggers: 30,
  cutsFrom: 0.7,
  cuts: 20,
  secondsPerCut: 0.05,
  damage: 15,
  burstsAt: 2,
  restsAt: 2.3,
  farthest: 16,
  reach: 10,
  burstDamage: 350,
  stunSeconds: 3,
} as const;

/** Three daggers on the ground, close enough to each other, close a cage of lightning. */
export const TRIANGLE_CAGE = {
  longestSide: 12,
  leastArea: 3,
  lasts: 6,
  secondsPerBeat: 0.5,
  damage: 12,
  wait: 10,
} as const;
