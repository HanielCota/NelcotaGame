import { clamp, smoothstep } from "../geometry/blend";
import { STEP_SECONDS, STEPS_PER_SECOND } from "../time";
import { type ActiveAction, elapsedOf } from "./action";
import { LEAP_SHOT } from "./bow/bow-skills";
import { FROST_LEAP } from "./bow/ice-skills";
import { COUNTER, DASH, DODGE, SWINGS } from "./skills";

/** The roll starts fast and loses more than half of its speed until the end. */
const DODGE_METERS_PER_SECOND = 11;
const DODGE_SLOWDOWN = 0.55;

function rolledMeters(elapsed: number): number {
  const seconds = Math.min(elapsed, DODGE.seconds);
  const lost = (DODGE_SLOWDOWN * seconds ** 2) / (2 * DODGE.seconds);

  return DODGE_METERS_PER_SECOND * (seconds - lost);
}

/** Shoots out and then glides to a stop. From 0 to 1. */
export function dashTravel(elapsed: number): number {
  const share = clamp((elapsed - DASH.leavesAt) / (DASH.stopsAt - DASH.leavesAt), 0, 1);

  return 1 - (1 - share ** 1.4) ** 3;
}

/** How far a body went since its action started. Less than 0 is backwards. */
function metersAt(action: ActiveAction, elapsed: number): number {
  switch (action.kind) {
    case "dodge":
      return rolledMeters(elapsed);
    case "swing":
      return action.meters * smoothstep(elapsed, 0, SWINGS[action.combo].landsAt);
    case "dash":
      return DASH.meters * dashTravel(elapsed);
    case "counter":
      return action.meters * smoothstep(elapsed, COUNTER.leavesAt, COUNTER.cutsAt);
    case "leapShot":
      return -LEAP_SHOT.meters * smoothstep(elapsed, LEAP_SHOT.leavesAt, LEAP_SHOT.landsAt);
    case "frostLeap":
      return -FROST_LEAP.meters * smoothstep(elapsed, FROST_LEAP.leavesAt, FROST_LEAP.landsAt);
    default:
      return 0;
  }
}

/** Measured over the whole step, so a move always has the same length. */
export function speedOf(action: ActiveAction): number {
  const elapsed = elapsedOf(action);

  return (metersAt(action, elapsed + STEP_SECONDS) - metersAt(action, elapsed)) * STEPS_PER_SECOND;
}
