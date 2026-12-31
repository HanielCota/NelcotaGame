import type { ComboStep, Swing } from "../skills";

/** The numbers of every move of the bat axe, in seconds and meters. */

/** From one side, from the other, and a heavy one over the head. Slower and wider than the swords. */
export const CLEAVES = [
  {
    seconds: 0.5,
    landsAt: 0.2,
    restsAt: 0.34,
    reach: 2.9,
    halfArc: 1.5,
    damage: 16,
    stride: 0.4,
  },
  {
    seconds: 0.5,
    landsAt: 0.2,
    restsAt: 0.34,
    reach: 2.9,
    halfArc: 1.5,
    damage: 17,
    stride: 0.4,
  },
  {
    seconds: 0.8,
    landsAt: 0.36,
    restsAt: 0.6,
    reach: 3.2,
    halfArc: 1.75,
    damage: 33,
    stride: 0.7,
  },
] as const satisfies Swing[];

/** The last cut of the combo opens the wound of who already bleeds. */
export const REAP_ON_BLEEDING = 40;

/** Which cut of the combo opens it. */
export const REAP_STEP: ComboStep = 2;

/** The axe leaves the hands, and comes back to them wherever they are. */
export const AXE_THROW = {
  releasesAt: 0.24,
  restsAt: 0.4,
  seconds: 0.62,
  wait: 8,
} as const;

/** A leap like the one of a bat over its prey. The blow lands on who is around when it ends. */
export const BAT_POUNCE = {
  leavesAt: 0.1,
  landsAt: 0.44,
  restsAt: 0.6,
  seconds: 0.8,
  farthest: 6.5,
  /** It stops this far before the place, so nobody lands inside a foe. */
  shortOf: 0.9,
  reach: 2.3,
  damage: 32,
  wait: 7,
} as const;

/** The gesture that calls the two bats. */
export const BAT_CALL = { callsAt: 0.2, restsAt: 0.32, seconds: 0.55, wait: 14 } as const;

/** It hurts everybody around, and then for a while her blows give her health back. */
export const NIGHTFALL = {
  landsAt: 0.5,
  restsAt: 0.72,
  seconds: 1,
  reach: 4.5,
  damage: 50,
  /** It has no wait. It is ready after blows with this much damage. */
  damageToFill: 200,
} as const;

/** After the night falls, each blow of the axe that hits somebody gives health back. */
export const BAT_NIGHT = { seconds: 11, healsPerBlow: 4, healsAtMost: 60 } as const;

/** What is left of the night of somebody. */
export interface Night {
  readonly steps: number;
  /** The health that it can still give. */
  readonly heals: number;
}

export const NO_NIGHT: Night = { steps: 0, heals: 0 };
