import { clamp } from "../../geometry/blend";
import { createChance } from "../../geometry/chance";
import {
  type GroundPoint,
  headingTo,
  lengthOf,
  metersBetween,
  pointAhead,
} from "../../geometry/shapes";
import { fitsBody, moveBody } from "../../movement/body";
import type { AilmentKind } from "../../players/vitals/ailments";
import { STEPS_PER_SECOND } from "../../time";
import { type AttackKind, ATTACKS, isWithin } from "./attacks";
import { isInShape } from "./shape";

/** Somebody that an enemy may go after. */
export interface Prey extends GroundPoint {
  /** Meters per second that they walk now, to each side. Without it, they stand still. */
  readonly pace?: GroundPoint;
  /** What a blow left on them, which another attack may take advantage of. */
  readonly ailment?: AilmentKind | undefined;
}

/** Somebody that an enemy may go after, or what they left to be taken for them. */
type Seen = GroundPoint & { readonly ailment?: { readonly kind: AilmentKind } | null };

/** Somebody as the enemies see them, with where they go since the step before. */
export function readPrey({ x, z, ailment }: Seen, before: GroundPoint): Prey {
  return {
    x,
    z,
    ailment: ailment?.kind,
    pace: { x: (x - before.x) * STEPS_PER_SECOND, z: (z - before.z) * STEPS_PER_SECOND },
  };
}

/** How an enemy aims. */
export interface Aimer extends GroundPoint {
  /** The room that its feet need. */
  readonly feet: number;
  /** Where its mud is. */
  readonly spots?: readonly GroundPoint[];
}

/** What an enemy knows, and what it did before. */
interface Chooser extends Aimer {
  readonly attacks: readonly AttackKind[];
  readonly lastAttack: AttackKind | null;
  /** How many attacks it has already done. */
  readonly attacksDone: number;
}

/** Less than the whole way, so who stops or turns when the mark shows up still leaves it. */
const LEAD_SHARE = 0.8;

/** A roll or a sprint is over before the blow, so it never aims farther ahead than this. */
const FARTHEST_LEAD = 4;

/** A charge looks for something in its way this often. */
const LOOK_METERS = 0.35;

/** Keeps the choices of two enemies apart. */
const PLACE_SEED = 97;
const TURN_SEED = 7919;

/** Where somebody will be when the first blow lands, if they go on as they are. */
function foresee(attack: AttackKind, { x, z, spots = [] }: Aimer, prey: Prey): GroundPoint {
  const { pace } = prey;

  if (pace === undefined) {
    return { x: prey.x, z: prey.z };
  }

  const { windupSeconds, zones } = ATTACKS[attack];
  const landings = zones({ from: { x, z }, target: prey, spots }).map(({ landsAt }) => landsAt);
  const seconds = windupSeconds + (landings.length === 0 ? 0 : Math.min(...landings));
  const ahead = Math.min(lengthOf(pace.x, pace.z) * seconds * LEAD_SHARE, FARTHEST_LEAD);
  const way = pointAhead({ x: 0, z: 0 }, headingTo({ x: 0, z: 0 }, pace), ahead);

  return moveBody(prey, way);
}

/** How many people an attack against one of them would catch. A trap waits for whoever comes. */
function countCaught(attack: AttackKind, enemy: Aimer, prey: Prey, preys: readonly Prey[]): number {
  const from = { x: enemy.x, z: enemy.z };
  const { spots = [] } = enemy;
  const zones = ATTACKS[attack].zones({ from, target: targetOf(attack, enemy, prey), spots });

  if (zones.some(({ leaves }) => leaves === "mine")) {
    return 1;
  }

  return preys
    .map((other) => foresee(attack, enemy, other))
    .filter((place) => zones.some(({ shape }) => isInShape(shape, place))).length;
}

/** If there is what it needs on the ground. */
export function isReady(attack: AttackKind, { spots = [] }: Pick<Aimer, "spots">): boolean {
  return ATTACKS[attack].needsMud === undefined || spots.length > 0;
}

/**
 * One of the attacks that reach somebody, and never the same one twice in a row for who knows more
 * than one. The more people an attack would catch, the more it is chosen, but none is ever left out,
 * so nobody knows what comes. Null when none reaches.
 */
export function chooseAttack(
  enemy: Chooser,
  prey: Prey,
  preys: readonly Prey[] = [prey],
): AttackKind | null {
  const { attacks, lastAttack, attacksDone, x, z } = enemy;
  const gap = metersBetween(enemy, prey);
  const able = attacks.filter(
    (attack) =>
      isWithin(attack, gap) &&
      isReady(attack, enemy) &&
      (attack !== lastAttack || attacks.length === 1),
  );

  if (able.length <= 1) {
    return able[0] ?? null;
  }

  const tickets = able.flatMap((attack) =>
    Array.from({ length: 1 + countCaught(attack, enemy, prey, preys) }, () => attack),
  );
  const seed = Math.round((x + z) * PLACE_SEED) + attacksDone * TURN_SEED;

  return tickets[Math.floor(createChance(seed)() * tickets.length)] ?? null;
}

/** Straight ahead, until something is in the way. */
function runStraight(
  from: GroundPoint,
  heading: number,
  meters: number,
  feet: number,
): GroundPoint {
  let spot = { x: from.x, z: from.z };

  for (let gone = LOOK_METERS; gone <= meters; gone += LOOK_METERS) {
    const next = pointAhead(from, heading, gone);

    if (!fitsBody(next, feet)) {
      return spot;
    }

    spot = next;
  }

  return spot;
}

/** Where an attack goes. The body only goes where it fits, and what is thrown flies over everything. */
export function targetOf(attack: AttackKind, enemy: Aimer, prey: Prey): GroundPoint {
  const { motion } = ATTACKS[attack];
  const { feet } = enemy;
  const aim = foresee(attack, enemy, prey);

  if (motion.kind === "leap") {
    return moveBody(enemy, { x: aim.x - enemy.x, z: aim.z - enemy.z }, feet);
  }

  if (motion.kind === "charge") {
    const meters = clamp(metersBetween(enemy, aim) + motion.beyond, 0, motion.farthest);

    return runStraight(enemy, headingTo(enemy, aim), meters, feet);
  }

  return aim;
}
