import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { BODY_RADIUS, fitsBody } from "../../movement/body";
import { stepsIn } from "../../time";
import { type Action, isNow } from "../action";
import type { Foe } from "../foe";
import { cutsOf, executionCutAt, isStormAction, type StormAction } from "./storm-action";
import { JUDGEMENT, MARK_JUMP, STORM_RETURN } from "./storm-skills";
import { foeOfCut } from "./storm-strikes";

/** How many shorter ways he tries before a jump goes nowhere. */
const LANDING_TRIES = 120;

/** Each cut of the last blow comes from another side, and never from the opposite one. */
const TURN_PER_CUT = 2.4;
const JUDGEMENT_RING = 0.6;

/** From the skin of who he cuts. */
const CUT_GAP = 0.6;

/** Where a jump ends, and to where he looks there. */
export interface Landing extends GroundPoint {
  readonly heading: number;
}

/** The closest place to the wanted one, on the way back to him, where a body fits. */
export function landingAt(from: GroundPoint, wanted: GroundPoint): GroundPoint {
  const back = headingTo(wanted, from);
  const away = metersBetween(wanted, from);

  for (let tried = 0; tried < LANDING_TRIES && tried * BODY_RADIUS < away; tried += 1) {
    const place = pointAhead(wanted, back, tried * BODY_RADIUS);

    if (fitsBody(place, BODY_RADIUS)) {
      return place;
    }
  }

  return { x: from.x, z: from.z };
}

function lookingAt(place: GroundPoint, seen: GroundPoint): Landing {
  return { x: place.x, z: place.z, heading: headingTo(place, seen) };
}

/** Beside who takes this cut, on one side and then on the other. */
function landingOfCut(
  from: GroundPoint,
  action: Extract<StormAction, { kind: "stormExecution" }>,
  foes: readonly Foe[],
): Landing | null {
  const { cuts } = cutsOf(action);
  const cut = Array.from({ length: cuts }, (_, index) => index).find((index) =>
    isNow(action, executionCutAt(action, index)),
  );
  const foe = cut === undefined ? undefined : foeOfCut(action, cut, foes);

  if (cut === undefined || foe === undefined) {
    return null;
  }

  const wanted = pointAhead(foe, cut * TURN_PER_CUT, foe.radius + BODY_RADIUS + CUT_GAP);

  return lookingAt(landingAt(from, wanted), foe);
}

function landingOfJudgement(
  { steps, target }: Extract<StormAction, { kind: "judgement" }>,
  heading: number,
): Landing | null {
  if (steps === stepsIn(JUDGEMENT.burstsAt)) {
    return { ...target, heading };
  }

  const cut = (steps - stepsIn(JUDGEMENT.cutsFrom)) / stepsIn(JUDGEMENT.secondsPerCut);

  if (!Number.isInteger(cut) || cut < 0 || cut >= JUDGEMENT.cuts) {
    return null;
  }

  const wanted = pointAhead(target, cut * TURN_PER_CUT, JUDGEMENT.reach * JUDGEMENT_RING);

  return lookingAt(landingAt(target, wanted), target);
}

/** Where he appears in this step, when he jumps through space. Null when his feet decide. */
export function landingOf(
  { x, z, heading }: Landing,
  action: Action,
  foes: readonly Foe[],
): Landing | null {
  if (!isStormAction(action)) {
    return null;
  }

  if (action.kind === "stormExecution") {
    return landingOfCut({ x, z }, action, foes);
  }

  if (action.kind === "judgement") {
    return landingOfJudgement(action, heading);
  }

  if (action.kind === "stormReturn") {
    return isNow(action, STORM_RETURN.arrivesAt) ? { ...action.target, heading } : null;
  }

  if (action.kind !== "markJump" || !isNow(action, MARK_JUMP.arrivesAt)) {
    return null;
  }

  const foe = foes.find(({ id }) => id === action.foe);

  return foe === undefined ? { ...action.target, heading } : lookingAt(action.target, foe);
}
