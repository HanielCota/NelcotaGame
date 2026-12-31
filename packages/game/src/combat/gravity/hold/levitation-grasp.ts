import { canFloat } from "../../../enemies/blows";
import { isEnemy, type Perch } from "../../../enemies/enemy";
import { lerp, smoothstep } from "../../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { stepsIn } from "../../../time";
import { type Action, elapsedOf } from "../../action";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { isSlamming, type Levitation, slamSecondsOf } from "../gravity-action";
import { HURL, LEVITATION, SLAM } from "../gravity-skills";
import { landingOf } from "./landing";
import { type Throwable, throwableAt } from "./throwables";

/** A stone for a boss comes out of the ground this far from its skin. */
const BESIDE_METERS = 0.8;

/** What the wand holds in the air, or has just thrown. */
export interface Grasp extends Perch {
  readonly id: string;
  /** Who holds it. */
  readonly owner: string;
  readonly steps: number;
  /** Null for an enemy, which is already drawn by itself. */
  readonly thing: Throwable | null;
}

interface Flight {
  readonly from: Perch;
  readonly to: GroundPoint;
  /** How long it takes, and how many steps are already behind. */
  readonly steps: number;
  readonly flown: number;
}

/** What only the match has to know about it. */
export interface HeldGrasp extends Grasp {
  /** The name of the enemy in the air. Null for a thing. */
  readonly foe: string | null;
  /** Null while it is held. */
  readonly flight: Flight | null;
}

/** Out of the ground, beside who is too heavy to float or where he points. */
function placeOfThing(from: GroundPoint, { target }: Levitation, heavy: Foe | undefined) {
  if (heavy === undefined) {
    return landingOf(from, target);
  }

  return landingOf(from, pointAhead(heavy, headingTo(heavy, from), heavy.radius + BESIDE_METERS));
}

/** What leaves the ground now. Who is a boss, or already in another hand, stays, and a stone comes instead. */
export function graspFor(
  action: Levitation,
  caster: GroundPoint,
  foes: readonly Foe[],
  { taken, chance }: { taken: readonly (string | null)[]; chance: () => number },
): Pick<HeldGrasp, "x" | "z" | "foe" | "thing"> {
  const foe = foes.find(({ id }) => id === action.foe);

  if (foe !== undefined && isEnemy(foe) && canFloat(foe) && !taken.includes(foe.id)) {
    return { x: foe.x, z: foe.z, foe: foe.id, thing: null };
  }

  const place = placeOfThing(caster, action, foe);

  return { ...place, foe: null, thing: throwableAt(place, chance) };
}

/** It rises, and each slam takes it to the ground and back. */
function heldHeight(action: Levitation): number {
  const { height, liftsAt, risesFor } = LEVITATION;
  const since = slamSecondsOf(action);

  if (since === null || since >= SLAM.seconds) {
    return height * smoothstep(elapsedOf(action), liftsAt, liftsAt + risesFor);
  }

  return since < SLAM.fallsFor
    ? height * (1 - (since / SLAM.fallsFor) ** 2)
    : height * smoothstep(since, SLAM.fallsFor, SLAM.seconds);
}

function fly(grasp: HeldGrasp, flight: Flight): HeldGrasp {
  const flown = flight.flown + 1;
  const share = Math.min(flown / flight.steps, 1);
  const arc = 4 * share * (1 - share) * HURL.arcMeters;

  return {
    ...grasp,
    x: lerp(flight.from.x, flight.to.x, share),
    z: lerp(flight.from.z, flight.to.z, share),
    height: share === 1 ? 0 : flight.from.height * (1 - share ** 2) + arc,
    flight: { ...flight, flown },
  };
}

function launch(grasp: HeldGrasp, target: GroundPoint, feet: number | undefined): Flight {
  const { x, z, height } = grasp;
  const to = landingOf(grasp, target, feet);
  const seconds = HURL.flightSeconds + metersBetween(grasp, to) * HURL.secondsPerMeter;

  return { from: { x, z, height }, to, steps: stepsIn(seconds), flown: 0 };
}

/** One step of it, with what its owner does now. Null when nobody holds it anymore. */
export function stepGrasp(
  before: HeldGrasp,
  action: Action | null,
  feet: number | undefined,
): HeldGrasp | null {
  const grasp = { ...before, steps: before.steps + 1 };

  if (grasp.flight !== null) {
    return fly(grasp, grasp.flight);
  }

  if (action?.kind === "levitation") {
    return { ...grasp, height: heldHeight(action) };
  }

  if (action?.kind !== "hurl") {
    return null;
  }

  return action.steps >= stepsIn(HURL.releasesAt)
    ? fly(grasp, launch(grasp, action.target, feet))
    : grasp;
}

export function hasLanded({ flight }: HeldGrasp): boolean {
  return flight !== null && flight.flown >= flight.steps;
}

/** Who is thrown takes all of it, and who is around takes less. A barrel spares nobody. */
function landThrow({ x, z, foe: thrown, thing }: HeldGrasp, foes: readonly Foe[]): Strike {
  const here = { x, z };
  const isBarrel = thing === "barrel";
  const reach = isBarrel ? HURL.barrelReach : HURL.reach;

  function takesAll(foe: Foe): boolean {
    return thing === null ? foe.id === thrown : isBarrel || gapTo(here, foe) <= HURL.coreRadius;
  }

  return {
    kind: isBarrel ? "barrel" : "hurl",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => foe.id === thrown || gapTo(here, foe) <= reach)
      .map((foe) => ({ foe, damage: takesAll(foe) ? HURL.impactDamage : HURL.aroundDamage })),
  };
}

/** What it hurts in this step, or null. */
export function landGrasp(
  grasp: HeldGrasp,
  action: Action | null,
  foes: readonly Foe[],
): Strike | null {
  if (hasLanded(grasp)) {
    return landThrow(grasp, foes);
  }

  if (action?.kind !== "levitation" || !isSlamming(action)) {
    return null;
  }

  const here = { x: grasp.x, z: grasp.z };
  const isUnder = (foe: Foe): boolean =>
    grasp.foe === null ? gapTo(here, foe) <= SLAM.reach : foe.id === grasp.foe;

  return {
    kind: "slam",
    from: here,
    to: here,
    hits: foes.filter(isUnder).map((foe) => ({ foe, damage: SLAM.damage })),
  };
}
