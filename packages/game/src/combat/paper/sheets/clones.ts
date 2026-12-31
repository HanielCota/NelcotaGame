import { approach, turnTowards } from "../../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../../geometry/shapes";
import { BODY_RADIUS, moveBody } from "../../../movement/body";
import { STEP_SECONDS, stepsIn } from "../../../time";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { CLONE_CALL } from "../paper-skills";
import { burstAt, nearestFoe } from "./burst";

/** Somebody made of sheets, who runs to an enemy and blows up. */
export const PAPER_CLONE = {
  metersPerSecond: 8.5,
  sight: 16,
  /** This close to somebody it blows up. */
  touches: 0.5,
  /** Whatever happens, it blows up after this. */
  livesFor: 4,
  damage: 60,
  reach: 2,
} as const;

const TURN_PER_SECOND = 12;
/** From one to the next, when they leave him. */
const OPENING = 0.7;

const LAST_STEP = stepsIn(PAPER_CLONE.livesFor);

export interface PaperClone extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly heading: number;
  readonly steps: number;
  readonly foe: string | null;
}

/** Three of them, open like a fan, and each one after somebody else while there is somebody else. */
export function spreadClones(
  owner: string,
  { x, z, heading }: GroundPoint & { readonly heading: number },
  preys: readonly Foe[],
): Omit<PaperClone, "id">[] {
  return Array.from({ length: CLONE_CALL.clones }, (_, index) => ({
    owner,
    x,
    z,
    heading: heading + (index - (CLONE_CALL.clones - 1) / 2) * OPENING,
    steps: 0,
    foe: preys[index % Math.max(preys.length, 1)]?.id ?? null,
  }));
}

/** Null when it has just blown up. */
export function stepClone(before: PaperClone, foes: readonly Foe[]): PaperClone | null {
  if (before.steps >= LAST_STEP) {
    return null;
  }

  const prey =
    foes.find(({ id }) => id === before.foe) ?? nearestFoe(before, foes, PAPER_CLONE.sight);

  if (prey !== undefined && gapTo(before, prey) <= PAPER_CLONE.touches) {
    return { ...before, steps: LAST_STEP };
  }

  const turn = approach(TURN_PER_SECOND, STEP_SECONDS);
  const heading =
    prey === undefined
      ? before.heading
      : turnTowards(before.heading, headingTo(before, prey), turn);
  const step = pointAhead({ x: 0, z: 0 }, heading, PAPER_CLONE.metersPerSecond * STEP_SECONDS);

  return {
    ...before,
    ...moveBody(before, step, BODY_RADIUS),
    heading,
    steps: before.steps + 1,
    foe: prey?.id ?? null,
  };
}

export function landClone(clone: PaperClone, foes: readonly Foe[]): Strike | null {
  return clone.steps === LAST_STEP
    ? burstAt(clone, { kind: "cloneBurst", ...PAPER_CLONE }, foes)
    : null;
}
