/** The numbers of every move of the engraver, in seconds and meters. */

/** The gouge cuts the air in front of him, and he walks meanwhile. */
export const GOUGE_CUT = {
  landsAt: 0.12,
  restsAt: 0.22,
  seconds: 0.32,
  /** The gouge is as tall as he is. */
  reach: 3.2,
  halfArc: 1.15,
  damage: 10,
} as const;

/** The third cut of the combo, which becomes a falcon of paper. */
export const FALCON_CUT = { releasesAt: 0.14 } as const;

/** One press sends a jaguar to who is pointed at. */
export const JAGUAR_CALL = {
  callsAt: 0.16,
  restsAt: 0.3,
  seconds: 0.5,
  /** From the skin of who it may jump on. */
  sight: 14,
  /** With nobody pointed at, it falls on the ground this far away at most. */
  farthest: 10,
  wait: 6,
} as const;

/** The ox rises under him, and he rides it to where he points. */
export const OX_RIDE = {
  risesFor: 0.22,
  /** From here on, the same button jumps off. */
  readyAt: 0.35,
  seconds: 2,
  metersPerSecond: 11,
  wait: 8,
} as const;

/** He is a drawing on the ground, which nothing hits, and comes out of it with a cut. */
export const PAGE_FOLD = {
  /** From here on, an attack brings him out before the end. */
  readyAt: 0.3,
  flatFor: 1.5,
  /** Counted from when he comes out. */
  cutsAfter: 0.12,
  restsAfter: 0.3,
  leavesAfter: 0.55,
  metersPerSecond: 8,
  reach: 3.4,
  damage: 40,
  wait: 9,
} as const;

/** The peacock opens its tail over a place, and the ground there is a page. */
export const PEACOCK_CALL = {
  callsAt: 0.4,
  restsAt: 0.7,
  seconds: 1,
  farthest: 9,
  damageToFill: 500,
} as const;
