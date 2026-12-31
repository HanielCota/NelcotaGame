import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { HEARTH_CALL } from "./bonfire-skills";

/** The fire on the ground, counted from when it lights up. At each beat it warms and burns. */
export const HEARTH = {
  reach: 3,
  beats: 8,
  secondsPerBeat: 0.5,
  /** The health of each beat, for every person who is inside. */
  heals: 3,
  /** What each beat takes from every enemy who is inside. */
  damage: 4,
  /** It goes out for a moment, and does nothing anymore. */
  fadeSeconds: 0.4,
} as const;

const BEAT_STEPS = stepsIn(HEARTH.secondsPerBeat);
const LAST_BEAT = HEARTH.beats * BEAT_STEPS;
const LAST_STEP = LAST_BEAT + stepsIn(HEARTH.fadeSeconds);

export interface Hearth extends GroundPoint {
  readonly id: string;
  /** Who lit it. */
  readonly owner: string;
  readonly steps: number;
}

/** Where the staff lights a hearth in this step, or null. */
export function calledHearth({ action }: Pick<Player, "action">): GroundPoint | null {
  return action.kind === "hearthCall" && isNow(action, HEARTH_CALL.callsAt) ? action.target : null;
}

/** Null when it is over. */
export function stepHearth(hearth: Hearth): Hearth | null {
  const steps = hearth.steps + 1;

  return steps >= LAST_STEP ? null : { ...hearth, steps };
}

export function isBeating({ steps }: Hearth): boolean {
  return steps > 0 && steps <= LAST_BEAT && steps % BEAT_STEPS === 0;
}

/** Friends stand on it with their feet, whatever their size. */
export function isWarmedBy(hearth: Hearth, body: GroundPoint): boolean {
  return hearth.steps <= LAST_BEAT && metersBetween(hearth, body) <= HEARTH.reach;
}

/** Tells the page about each beat, even when no enemy is inside. */
export function landHearth(hearth: Hearth, foes: readonly Foe[]): Strike | null {
  if (!isBeating(hearth)) {
    return null;
  }

  const here = { x: hearth.x, z: hearth.z };

  return {
    kind: "hearth",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => gapTo(here, foe) <= HEARTH.reach)
      .map((foe) => ({ foe, damage: HEARTH.damage })),
  };
}
