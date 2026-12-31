import { isBossFoe } from "../../../enemies/bosses";
import { isEnemy, type Perch } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import { lerp } from "../../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import type { Foe } from "../../foe";
import { HURL } from "../gravity-skills";
import { roamOf } from "./carried";
import { type Landing, landingOf } from "./landing";

/** The way of something from the hand of somebody to the ground. */
export interface Flight {
  readonly from: Perch;
  readonly to: GroundPoint;
  readonly isWall: boolean;
  /** How long it takes. */
  readonly steps: number;
}

/** Where a throw goes: away from him, and through where it floats. */
export function throwTarget(
  thrower: GroundPoint,
  held: GroundPoint,
  foe: Foe | undefined,
  heading = headingTo(thrower, held),
): GroundPoint {
  return pointAhead(held, heading, isBossFoe(foe) ? HURL.bossMeters : HURL.meters);
}

/** Where it falls, with the walls that are on the way. */
export function landingOfThrow(
  from: GroundPoint,
  target: GroundPoint,
  foe: Foe | undefined,
): Landing {
  const feet = foe !== undefined && isEnemy(foe) ? feetOf(foe) : undefined;

  return landingOf(from, roamOf(foe, target), feet);
}

export function flightOf(from: Perch, target: GroundPoint, foe: Foe | undefined): Flight {
  const { place: to, isWall } = landingOfThrow(from, target, foe);
  const seconds = Math.max(metersBetween(from, to) / HURL.metersPerSecond, HURL.leastFlightSeconds);
  const { x, z, height } = from;

  return { from: { x, z, height }, to, isWall, steps: stepsIn(seconds) };
}

/** Where it is after this many steps in the air. */
export function placeInFlight({ from, to, steps }: Flight, flown: number): Perch {
  const share = Math.min(flown / steps, 1);
  const arc = 4 * share * (1 - share) * HURL.arcMeters;

  return {
    x: lerp(from.x, to.x, share),
    z: lerp(from.z, to.z, share),
    height: share === 1 ? 0 : from.height * (1 - share ** 2) + arc,
  };
}
