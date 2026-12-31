import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";
import { EXTERMINATION } from "./leaf-skills";

const FIRST_CUT_STEP = stepsIn(EXTERMINATION.closesFor);
const CUT_STEPS = stepsIn(EXTERMINATION.secondsPerCut);
const LAST_STEP = FIRST_CUT_STEP + EXTERMINATION.cuts * CUT_STEPS;

/** The leaves that closed around a place. */
export interface LeafSphere extends GroundPoint {
  readonly id: string;
  /** Who closed it. */
  readonly owner: string;
  readonly steps: number;
}

/** How it brings who is around to its middle. */
export const SPHERE_PULL = {
  reach: EXTERMINATION.pullReach,
  metersPerSecond: EXTERMINATION.metersPerSecond,
  closestMeters: 0.5,
} as const;

/** Where a sphere closes in this step, or null. */
export function closedSphere({ action }: Pick<Player, "action">): GroundPoint | null {
  return action.kind === "extermination" && isNow(action, EXTERMINATION.callsAt)
    ? action.target
    : null;
}

/** Null when it is over. */
export function stepSphere(sphere: LeafSphere): LeafSphere | null {
  const steps = sphere.steps + 1;

  return steps > LAST_STEP ? null : { ...sphere, steps };
}

export function landSphere(sphere: LeafSphere, foes: readonly Foe[]): Strike | null {
  const { x, z } = sphere;
  const cutting = sphere.steps - FIRST_CUT_STEP;

  if (cutting <= 0 || cutting % CUT_STEPS !== 0) {
    return null;
  }

  const { reach, damage } = EXTERMINATION;

  return {
    kind: "extermination",
    from: { x, z },
    to: { x, z },
    hits: foes.filter((foe) => gapTo(sphere, foe) <= reach).map((foe) => ({ foe, damage })),
  };
}
