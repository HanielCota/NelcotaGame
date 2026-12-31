import { lerp } from "../../geometry/blend";
import { type GroundPoint, metersBetween, pointAhead } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import type { Player } from "../../players/player";
import { STEP_SECONDS, stepsIn } from "../../time";
import { isNow } from "../action";
import { type Foe, gapToWay } from "../foe";
import type { Strike } from "../strikes";
import { AXE_THROW } from "./axe-skills";

/** The way out and the way back take the same time, wherever its owner went. */
export const THROWN_AXE = {
  meters: 7.5,
  outSeconds: 0.45,
  backSeconds: 0.45,
  halfWidth: 1.2,
  /** Once on the way out, and once more on the way back. */
  damage: 20,
} as const;

/** It leaves the hands this far ahead of the body. */
const BIRTH_METERS = 0.6;

const METERS_PER_STEP = (THROWN_AXE.meters / THROWN_AXE.outSeconds) * STEP_SECONDS;

const TURNING_STEP = stepsIn(THROWN_AXE.outSeconds);
const LAST_STEP = TURNING_STEP + stepsIn(THROWN_AXE.backSeconds);

/** For this long, from the start of the gesture, her hands have no axe. */
export const UNARMED_STEPS = stepsIn(AXE_THROW.releasesAt) + LAST_STEP;

/** If it already left the hands of somebody and did not come back. */
export function isAxeAway({ unarmedSteps }: Pick<Player, "unarmedSteps">): boolean {
  return unarmedSteps > 0 && unarmedSteps <= LAST_STEP;
}

export interface ThrownAxe extends GroundPoint {
  readonly id: string;
  /** Who threw it. */
  readonly owner: string;
  readonly heading: number;
  readonly steps: number;
}

/** What only the match has to know about it. */
export interface FlyingAxe extends ThrownAxe {
  /** Where the way back starts. */
  readonly turnsAt: GroundPoint;
  /** The names of who it already hit on this way. */
  readonly struck: readonly string[];
}

export function isThrowingAxe({ action }: Pick<Player, "action">): boolean {
  return action.kind === "axeThrow" && isNow(action, AXE_THROW.releasesAt);
}

export function throwAxe(id: string, owner: string, thrower: Player): FlyingAxe {
  const place = pointAhead(thrower, thrower.heading, BIRTH_METERS);

  return { id, owner, ...place, heading: thrower.heading, steps: 0, turnsAt: place, struck: [] };
}

/** A wall holds it, and it waits there for the way back. */
function flyOut({ heading, ...axe }: FlyingAxe): GroundPoint {
  const here = { x: axe.x, z: axe.z };
  const ahead = pointAhead(here, heading, METERS_PER_STEP);

  return stopsArrow(ahead) ? here : ahead;
}

function flyBack({ turnsAt }: FlyingAxe, steps: number, owner: GroundPoint): GroundPoint {
  const share = (steps - TURNING_STEP) / (LAST_STEP - TURNING_STEP);

  return { x: lerp(turnsAt.x, owner.x, share), z: lerp(turnsAt.z, owner.z, share) };
}

/** Where it turns back, when nobody moves until then. */
export function throwWay(
  thrower: GroundPoint,
  heading: number,
): { from: GroundPoint; to: GroundPoint } {
  const from = pointAhead(thrower, heading, BIRTH_METERS);
  let to = from;

  for (let step = 0; step < TURNING_STEP; step += 1) {
    const ahead = pointAhead(to, heading, METERS_PER_STEP);

    if (stopsArrow(ahead)) {
      break;
    }

    to = ahead;
  }

  return { from, to };
}

export interface AxeStep {
  /** Null when it is in the hands again. */
  readonly axe: FlyingAxe | null;
  /** Who it cut in this step. */
  readonly strike: Strike | null;
}

/** Moves the axe by one step. Without an owner to come back to, it is over. */
export function stepThrownAxe(
  axe: FlyingAxe,
  owner: GroundPoint | null,
  foes: readonly Foe[],
): AxeStep {
  if (owner === null) {
    return { axe: null, strike: null };
  }

  const steps = axe.steps + 1;
  const from = { x: axe.x, z: axe.z };
  const to = steps <= TURNING_STEP ? flyOut(axe) : flyBack(axe, steps, owner);
  const hit = foes.filter(
    (foe) => !axe.struck.includes(foe.id) && gapToWay(from, to, foe) <= THROWN_AXE.halfWidth,
  );
  const isTurning = steps === TURNING_STEP;
  const next = {
    ...axe,
    ...to,
    steps,
    turnsAt: steps <= TURNING_STEP ? to : axe.turnsAt,
    struck: isTurning ? [] : [...axe.struck, ...hit.map(({ id }) => id)],
  };

  return {
    axe: steps >= LAST_STEP ? null : next,
    strike:
      hit.length === 0
        ? null
        : {
            kind: "thrownAxe",
            from: metersBetween(from, to) === 0 ? { x: owner.x, z: owner.z } : from,
            to,
            hits: hit.map((foe) => ({ foe, damage: THROWN_AXE.damage })),
          },
  };
}
