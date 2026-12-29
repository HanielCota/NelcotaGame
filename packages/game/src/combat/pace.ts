import { clamp, smoothstep } from "../geometry/blend";
import { STEP_SECONDS, STEPS_PER_SECOND } from "../time";
import { type ActiveAction, elapsedOf } from "./action";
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

/** How far a body went since its action started. */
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
    case "whirlwind":
    case "skySword":
    case "parry":
    case "fallen":
      return 0;
  }
}

/** Measured over the whole step, so a move always has the same length. */
export function speedOf(action: ActiveAction): number {
  const elapsed = elapsedOf(action);

  return (metersAt(action, elapsed + STEP_SECONDS) - metersAt(action, elapsed)) * STEPS_PER_SECOND;
}
