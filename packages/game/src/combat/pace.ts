import { clamp, smoothstep } from "../geometry/blend";
import { STEP_SECONDS, STEPS_PER_SECOND } from "../time";
import { type ActiveAction, elapsedOf } from "./action";
import { BAT_POUNCE, CLEAVES } from "./axe/axe-skills";
import { FROST_LEAP } from "./bow/ice-skills";
import { UMBRAL_STEP } from "./eclipse/eclipse-skills";
import { type LeafLeap, paced } from "./leaves/leaf-action";
import { EXECUTION, FLASH_STEP, NOBLE_CUTS, SPIRIT_DANCE } from "./leaves/leaf-skills";
import { COUNTER, DASH, DODGE, SWINGS } from "./skills";
import { quickened } from "./storm/storm-action";
import { STORM_CUTS, THUNDER_TOP } from "./storm/storm-skills";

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

/** It leaves at full speed, and slows down until it stops. */
function slidMeters(elapsed: number): number {
  return UMBRAL_STEP.meters * (1 - (1 - clamp(elapsed / UMBRAL_STEP.slidesFor, 0, 1)) ** 2);
}

const LEAPS = { flashStep: FLASH_STEP, spiritDance: SPIRIT_DANCE, execution: EXECUTION } as const;

/** Faster than the eye, from one place to the other. */
function leaptMeters({ kind, meters }: LeafLeap, elapsed: number): number {
  const { leavesAt, arrivesAt } = LEAPS[kind];

  return meters * smoothstep(elapsed, leavesAt, arrivesAt);
}

/** The cuts of the katana go ahead as far as the target asks for. */
function cutMeters(cut: Extract<ActiveAction, { kind: "nobleCut" }>, elapsed: number): number {
  return cut.meters * smoothstep(elapsed, 0, paced(cut, NOBLE_CUTS[cut.combo].landsAt));
}

/** The jumps of the storm go through space, and no meters. Only these two run. */
function stormMeters(action: ActiveAction, elapsed: number): number {
  if (action.kind === "stormCut") {
    const landsAt = quickened(action, STORM_CUTS[action.combo].landsAt);

    return action.meters * smoothstep(elapsed, 0, landsAt);
  }

  return action.kind === "thunderTop"
    ? THUNDER_TOP.meters * smoothstep(elapsed, 0, THUNDER_TOP.landsAt)
    : 0;
}

function leafMeters(action: ActiveAction, elapsed: number): number {
  switch (action.kind) {
    case "nobleCut":
      return cutMeters(action, elapsed);
    case "flashStep":
    case "spiritDance":
    case "execution":
      return leaptMeters(action, elapsed);
    default:
      return stormMeters(action, elapsed);
  }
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
    case "frostLeap":
      return -FROST_LEAP.meters * smoothstep(elapsed, FROST_LEAP.leavesAt, FROST_LEAP.landsAt);
    case "cleave":
      return action.meters * smoothstep(elapsed, 0, CLEAVES[action.combo].landsAt);
    case "batPounce":
      return action.meters * smoothstep(elapsed, BAT_POUNCE.leavesAt, BAT_POUNCE.landsAt);
    case "umbralStep":
      return action.isBack ? -slidMeters(elapsed) : slidMeters(elapsed);
    default:
      return leafMeters(action, elapsed);
  }
}

/** Measured over the whole step, so a move always has the same length. */
export function speedOf(action: ActiveAction): number {
  const elapsed = elapsedOf(action);

  return (metersAt(action, elapsed + STEP_SECONDS) - metersAt(action, elapsed)) * STEPS_PER_SECOND;
}
