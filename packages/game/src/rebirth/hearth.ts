import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import type { Phase } from "../phase";
import { arriveAt } from "../players/arrival";

/** Who fell stands again beside the campfire of the village where everybody starts. */
export const REBIRTH = {
  /** How close a friend stays to who is on the ground. */
  reach: 2.4,
  /** How long they stay there, without being hurt. */
  vigilSeconds: 5,
  /** Of everybody together, whoever falls. */
  perPhase: 3,
  /** Nothing hurts who has just stood up. */
  safeSeconds: 2,
  /**
   * The bosses keep their wounds for this long after the last one stands again. It is enough to run
   * from the campfire to the farthest boss, or going there would undo the fight.
   */
  truceSeconds: 20,
} as const;

/** Between the fire and who lies around it, in two circles. A closer body would be on the flames. */
const BED_CIRCLES = [2.3, 3.1];

/** Somebody this close to the fire has already been brought to it. */
const BESIDE_METERS = 3.4;

/** Where the campfire of the village of this phase burns. */
export function hearthOf(phase: Phase): GroundPoint {
  const { name, landmarks } = landOf(phase);
  const [fire] = landmarks.campfire?.places ?? [];

  if (fire === undefined) {
    throw new Error(`The land "${name}" has no campfire.`);
  }

  return { x: fire.x, z: fire.z };
}

export function isBesideHearth(hearth: GroundPoint, body: GroundPoint): boolean {
  return metersBetween(hearth, body) <= BESIDE_METERS;
}

/** Where the next one lies, beside the fire and not over anybody. */
export function bedAt(hearth: GroundPoint, others: readonly GroundPoint[]): GroundPoint {
  return arriveAt(hearth, others, BED_CIRCLES);
}

/** Somebody on the ground, and for how many steps the others have been doing something for them. */
export interface Care {
  readonly who: string;
  readonly steps: number;
}

/** What everybody knows about who may still come back in this phase. */
export interface Hope {
  readonly rebirthsLeft: number;
  /** Who the two cats and the bird are taking to the campfire. Null while they play. */
  readonly haul: Care | null;
  /** The friend beside who fell, or the one who has been there for the longest. Null without any. */
  readonly vigil: Care | null;
  /** False while somebody is on the ground, and while they still run back to the fight. */
  readonly canBossesHeal: boolean;
  /** Nobody is left to help, and the phase is about to start again. */
  readonly isLost: boolean;
  /** How many times this phase was lost. */
  readonly losses: number;
}
