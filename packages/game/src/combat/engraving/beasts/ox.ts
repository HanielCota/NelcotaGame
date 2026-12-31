import { isBossFoe } from "../../../enemies/bosses";
import { type GroundPoint, pointAhead } from "../../../geometry/shapes";
import { STEP_SECONDS, stepsIn } from "../../../time";
import { type Foe, gapToWay } from "../../foe";
import type { Strike } from "../../strikes";
import type { Beast } from "./beast";
import { DRAWING } from "./drawing";

/** The ox of paper, for who is on its way. */
export const OX = {
  halfWidth: 1.2,
  damage: 60,
  bossDamage: 80,
  /** The one that rises from a drawing runs straight, with nobody on its back. */
  metersPerSecond: 14,
  meters: 11,
} as const;

const LAST_STEP = stepsIn(OX.meters / OX.metersPerSecond);

/** The step of an ox, and who it already trampled. Each one is hit only once. */
export interface Trample {
  readonly from: GroundPoint;
  readonly to: GroundPoint;
  readonly struck: readonly string[];
  readonly isRisen: boolean;
}

/** Null when nobody new was on the way. */
export function landOx(
  { from, to, struck, isRisen }: Trample,
  foes: readonly Foe[],
): Strike | null {
  const share = isRisen ? DRAWING.damageShare : 1;
  const hits = foes
    .filter((foe) => !struck.includes(foe.id) && gapToWay(from, to, foe) <= OX.halfWidth)
    .map((foe) => ({ foe, damage: (isBossFoe(foe) ? OX.bossDamage : OX.damage) * share }));

  return hits.length === 0 ? null : { kind: isRisen ? "risenOx" : "oxTrample", from, to, hits };
}

/** Null when it ran the whole way. */
export function stepOx(before: Beast): Beast | null {
  const steps = before.steps + 1;

  return steps > LAST_STEP
    ? null
    : {
        ...before,
        ...pointAhead(before, before.heading, OX.metersPerSecond * STEP_SECONDS),
        steps,
      };
}
