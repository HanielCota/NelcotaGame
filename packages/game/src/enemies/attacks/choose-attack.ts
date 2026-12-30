import { clamp } from "../../geometry/blend";
import { createChance } from "../../geometry/chance";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { fitsBody, moveBody } from "../../movement/body";
import { type AttackKind, ATTACKS, isWithin } from "./attacks";

/** What an enemy knows, and what it did before. */
interface Chooser extends GroundPoint {
  readonly attacks: readonly AttackKind[];
  readonly lastAttack: AttackKind | null;
  /** How many attacks it has already done. */
  readonly attacksDone: number;
}

/** A charge looks for something in its way this often. */
const LOOK_METERS = 0.35;

/** Keeps the choices of two enemies apart. */
const PLACE_SEED = 97;
const TURN_SEED = 7919;

/**
 * One of the attacks that reach this far, and never the same one twice in a row for who knows more
 * than one. Null when none reaches.
 */
export function chooseAttack(enemy: Chooser, gap: number): AttackKind | null {
  const { attacks, lastAttack, attacksDone, x, z } = enemy;
  const able = attacks.filter(
    (attack) => isWithin(attack, gap) && (attack !== lastAttack || attacks.length === 1),
  );
  const seed = Math.round((x + z) * PLACE_SEED) + attacksDone * TURN_SEED;
  const choice = Math.floor(createChance(seed)() * able.length);

  return able[choice] ?? null;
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
export function targetOf(
  attack: AttackKind,
  from: GroundPoint,
  prey: GroundPoint,
  feet: number,
): GroundPoint {
  const { motion } = ATTACKS[attack];

  if (motion.kind === "leap") {
    return moveBody(from, { x: prey.x - from.x, z: prey.z - from.z }, feet);
  }

  if (motion.kind === "charge") {
    const meters = clamp(metersBetween(from, prey) + motion.beyond, 0, motion.farthest);

    return runStraight(from, headingTo(from, prey), meters, feet);
  }

  return { x: prey.x, z: prey.z };
}
