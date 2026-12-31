/** The numbers of every move of the paper angel, in seconds and meters. */

/** The common attack: three, five and seven stars, one right behind the other. */
export const STAR_THROW = {
  stars: [3, 5, 7],
  releasesAt: 0.08,
  /** Two steps. */
  secondsPerStar: 1 / 30,
  /** From one star to the next, in radians. */
  spread: 0.05,
  seconds: [0.4, 0.46, 0.6],
} as const;

export const BUTTERFLY_CALL = {
  butterflies: 12,
  callsAt: 0.18,
  restsAt: 0.32,
  seconds: 0.5,
  /** From his place, and from each butterfly that lost who it was after. */
  sight: 14,
  wait: 7,
} as const;

/** The sheets fly to one foe and close around them. */
export const WHITE_BURIAL = {
  callsAt: 0.18,
  restsAt: 0.35,
  seconds: 0.55,
  /** From the skin of who it may close on. */
  sight: 12,
  /** With nobody pointed at, the sheets fall on the ground this far away at most. */
  farthest: 10,
  wait: 10,
} as const;

/** His body is a swarm of sheets: nothing hurts him, and he cuts who he goes through. */
export const SHEET_DANCE = {
  /** From here on, any other move puts him together again before the end. */
  readyAt: 0.4,
  seconds: 2.5,
  firstCutAt: 0.3,
  secondsPerCut: 0.5,
  metersPerSecond: 8,
  reach: 2.2,
  damage: 15,
  wait: 9,
} as const;

export const CLONE_CALL = {
  clones: 3,
  callsAt: 0.18,
  restsAt: 0.32,
  seconds: 0.5,
  wait: 13,
} as const;

/** He throws one sheet, and may throw the next one when this is over. */
export const BOMB_THROW = {
  throwsAt: 0.1,
  seconds: 0.4,
  farthest: 8,
  /** A pointer this close to the skin of somebody puts it on them. */
  sticksWithin: 0.8,
} as const;

export const DETONATION = { burstsAt: 0.12, restsAt: 0.2, seconds: 0.35 } as const;

/** He opens the wings, rises, the ground turns into sheets, and he closes his hand. */
export const OCEAN_CALL = {
  opensAt: 1.4,
  restsAt: 2.1,
  seconds: 2.4,
  damageToFill: 900,
} as const;

/** The two wings, open for as long as he asks for it and has stamina. */
export const PAPER_WINGS = {
  metersPerSecond: 10,
  staminaPerSecond: 24,
  /** With less than this they do not open again, or they would open and close all the time. */
  leastStamina: 30,
} as const;

/** What happens to his body when somebody hurts it. */
export const ORIGAMI_BODY = {
  /** Of his whole health, for each time that a part of him flies away. */
  tearShare: 0.1,
  butterfliesPerTear: 3,
  /** Instead of falling, he goes around as a swarm, and chooses where to be a person again. */
  swarmSeconds: 3,
  swarmMetersPerSecond: 9,
  rebuiltShare: 0.35,
  rebuildWait: 120,
} as const;
