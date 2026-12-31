import { isEnemy, type Perch } from "../../../enemies/enemy";
import { feetOf } from "../../../enemies/mind/walk";
import { lerp } from "../../../geometry/blend";
import { type GroundPoint, metersBetween } from "../../../geometry/shapes";
import type { Player } from "../../../players/player";
import { STEPS_PER_SECOND, stepsIn } from "../../../time";
import { isPast } from "../../action";
import { type Foe, gapTo } from "../../foe";
import type { Strike } from "../../strikes";
import { BUMP, HURL } from "../gravity-skills";
import { type Carried, isBossFoe, roamOf } from "./carried";
import { landingOf } from "./landing";
import type { Throwable } from "./throwables";

/** Of a stone, a crate or a barrel, in meters. */
const THING_RADIUS = 0.55;

/** What the wand holds in the air, or has just thrown. */
export interface Grasp extends Perch {
  readonly id: string;
  /** Who holds it. */
  readonly owner: string;
  readonly steps: number;
  /** The name of the enemy in the air. Null for a thing. */
  readonly foe: string | null;
  /** Null for an enemy, which is already drawn by itself. */
  readonly thing: Throwable | null;
}

interface Flight {
  readonly from: Perch;
  readonly to: GroundPoint;
  readonly isWall: boolean;
  /** How long it takes, and how many steps are already behind. */
  readonly steps: number;
  readonly flown: number;
}

/** What only the match has to know about it. */
export interface HeldGrasp extends Grasp {
  /** Null while it is held. */
  readonly flight: Flight | null;
  /** Who it hit on its way, and in which of its steps. */
  readonly struck: ReadonlyMap<string, number>;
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

function launch(grasp: HeldGrasp, target: GroundPoint, foe: Foe | undefined): Flight {
  const { x, z, height } = grasp;
  const feet = foe !== undefined && isEnemy(foe) ? feetOf(foe) : undefined;
  const { place: to, isWall } = landingOf(grasp, roamOf(foe, target), feet);
  const seconds = Math.max(
    metersBetween(grasp, to) / HURL.metersPerSecond,
    HURL.leastFlightSeconds,
  );

  return { from: { x, z, height }, to, isWall, steps: stepsIn(seconds), flown: 0 };
}

/** If his hand still has the same thing in it. */
function isHeldBy({ foe }: HeldGrasp, carried: Carried | null): carried is Carried {
  return carried !== null && carried.foe === foe;
}

/** One step of it, with what its owner does now. Null when nobody holds it anymore. */
export function stepGrasp(
  before: HeldGrasp,
  owner: Pick<Player, "action" | "carried"> | null,
  foe: Foe | undefined,
): HeldGrasp | null {
  const grasp = { ...before, steps: before.steps + 1 };

  if (grasp.flight !== null) {
    return fly(grasp, grasp.flight);
  }

  if (owner === null) {
    return null;
  }

  const { action, carried } = owner;

  if (isHeldBy(grasp, carried)) {
    const { x, z, height } = carried;

    return { ...grasp, x, z, height };
  }

  if (action.kind !== "hurl") {
    return null;
  }

  return isPast(action, HURL.releasesAt)
    ? fly({ ...grasp, struck: new Map() }, launch(grasp, action.target, foe))
    : grasp;
}

export function hasLanded({ flight }: HeldGrasp): boolean {
  return flight !== null && flight.flown >= flight.steps;
}

/** Who is thrown takes all of it, and who is around takes less. A barrel spares nobody. */
function landThrow({ x, z, foe: thrown, thing, flight }: HeldGrasp, foes: readonly Foe[]): Strike {
  const here = { x, z };
  const isBarrel = thing === "barrel";
  const reach = isBarrel ? HURL.barrelReach : HURL.reach;
  const wall = flight?.isWall === true ? HURL.wallDamage : 0;

  function damageTo(foe: Foe): number {
    if (foe.id === thrown) {
      return (isBossFoe(foe) ? HURL.bossDamage : HURL.thrownDamage) + wall;
    }

    // A thing breaks on the first one that it touches.
    const isInFull = isBarrel || (thing !== null && gapTo(here, foe) <= THING_RADIUS + BUMP.reach);

    return isInFull ? HURL.thrownDamage : HURL.aroundDamage;
  }

  return {
    kind: isBarrel ? "barrel" : "hurl",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => foe.id === thrown || gapTo(here, foe) <= reach)
      .map((foe) => ({ foe, damage: damageTo(foe) })),
  };
}

/** Who is under it now, and was not hit a moment ago. */
function touchedBy({ x, z, foe: held, steps, struck }: HeldGrasp, foes: readonly Foe[]): Foe[] {
  const radius = foes.find(({ id }) => id === held)?.radius ?? THING_RADIUS;

  return foes.filter((foe) => {
    const last = struck.get(foe.id);
    const isRested = last === undefined || steps - last >= stepsIn(BUMP.againAfter);

    return foe.id !== held && isRested && gapTo({ x, z }, foe) <= radius + BUMP.reach;
  });
}

/** What one step of it did to who was on its way. */
interface Passage {
  readonly grasp: HeldGrasp;
  readonly strike: Strike | null;
}

/** It hits whoever it finds, in the hand of who holds it and in its flight. */
export function passGrasp(before: GroundPoint, grasp: HeldGrasp, foes: readonly Foe[]): Passage {
  if (hasLanded(grasp)) {
    return { grasp, strike: landThrow(grasp, foes) };
  }

  const { x, z, flight, thing, steps } = grasp;
  const speed = metersBetween(before, grasp) * STEPS_PER_SECOND;
  const touched = speed >= BUMP.leastMetersPerSecond ? touchedBy(grasp, foes) : [];

  if (touched.length === 0) {
    return { grasp, strike: null };
  }

  if (flight !== null && thing !== null) {
    const broken = { ...grasp, height: 0, flight: { ...flight, flown: flight.steps } };

    return { grasp: broken, strike: landThrow(broken, foes) };
  }

  const damage = flight === null ? BUMP.damage : HURL.passDamage;

  return {
    grasp: {
      ...grasp,
      struck: new Map([...grasp.struck, ...touched.map(({ id }) => [id, steps] as const)]),
    },
    strike: {
      kind: "bump",
      from: { x: before.x, z: before.z },
      to: { x, z },
      hits: touched.map((foe) => ({ foe, damage })),
    },
  };
}
