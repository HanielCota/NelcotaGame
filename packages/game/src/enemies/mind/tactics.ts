import { clamp, turnBetween, turnTowards } from "../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import { ATTACKS } from "../attacks/attacks";
import type { Prey } from "../attacks/choose-attack";
import { type Enemy, type EnemyAction, fullHealthOf, speedOf } from "../enemy";
import { ENEMIES } from "../traits";
import { walkTo } from "./walk";

/** Who is this close to somebody belongs to the same group around them. */
const PACK_METERS = 9;

/** Two of a group want at least this turn between them, seen from who they surround. */
const ROOM_AROUND = 1.3;
const WIDEST_TURN = 1.1;

/** Its place in the circle is always this much closer than where it is now. */
const CLOSER_METERS = 1.8;
const CLOSEST_METERS = 0.9;

/** It goes to where a runner will be this much later, and not to where they are. */
const MOST_FORESIGHT = 0.7;

const CALL_METERS = 9;

/** Who has less than this of its health looks for somebody to heal it. */
const HURT_SHARE = 0.45;
const MENDABLE_SHARE = 0.75;
const SHELTER_METERS = 14;

/** Close enough to be healed, and far enough to leave room for the others. */
const SHELTERED_METERS = 3.5;

const SIDESTEP_TURN = 0.45;
const SIDESTEP_PACE = 0.85;

/** How much of the way to who it fights the body turns in one step. */
const LOOK_SHARE = 0.2;

/** What an enemy does while it is in a fight. */
const FIGHTS: ReadonlySet<EnemyAction["kind"]> = new Set([
  "chase",
  "windup",
  "attack",
  "rest",
  "hurt",
]);

/** Another fruit in a fight. The bosses fight alone. */
function isPartner(enemy: Enemy, other: Enemy): boolean {
  return other.id !== enemy.id && !ENEMIES[other.kind].isBoss && FIGHTS.has(other.action.kind);
}

/** If a friend near it already saw somebody. */
export function isCalled(enemy: Enemy, others: readonly Enemy[]): boolean {
  return (
    !ENEMIES[enemy.kind].isBoss &&
    others.some((other) => isPartner(enemy, other) && metersBetween(enemy, other) <= CALL_METERS)
  );
}

/** Where somebody will be when it gets there, if they go on as they are. */
function meetingPoint(enemy: Enemy, prey: Prey): GroundPoint {
  const { x: aheadX, z: aheadZ } = prey.pace ?? { x: 0, z: 0 };
  const seconds = Math.min(metersBetween(enemy, prey) / speedOf(enemy), MOST_FORESIGHT);

  return { x: prey.x + aheadX * seconds, z: prey.z + aheadZ * seconds };
}

/**
 * Where one of a group walks to: to its own side of who they fight, away from the friends that are
 * already on the same side. So they close a circle instead of making a line.
 */
export function surround(enemy: Enemy, prey: Prey, others: readonly Enemy[]): GroundPoint {
  const goal = meetingPoint(enemy, prey);
  const side = headingTo(goal, enemy);
  let turn = 0;

  for (const other of others) {
    if (!isPartner(enemy, other) || metersBetween(other, prey) > PACK_METERS) {
      continue;
    }

    const apart = turnBetween(headingTo(goal, other), side);
    // From the very same side, their names say who goes to the left.
    const way = apart === 0 ? Number(enemy.id > other.id) * 2 - 1 : Math.sign(apart);

    turn += way * Math.max(1 - Math.abs(apart) / ROOM_AROUND, 0);
  }

  if (turn === 0) {
    return goal;
  }

  const meters = Math.max(metersBetween(enemy, goal) - CLOSER_METERS, CLOSEST_METERS);

  return pointAhead(goal, side + clamp(turn, -1, 1) * WIDEST_TURN, meters);
}

/** Walks around who it fights, looking at them. The side changes after each throw. */
export function sidestep(enemy: Enemy, prey: Prey): Enemy {
  const way = (enemy.attacksDone + Number(enemy.id.at(-1))) % 2 === 0 ? 1 : -1;
  const spot = pointAhead(
    prey,
    headingTo(prey, enemy) + way * SIDESTEP_TURN,
    metersBetween(enemy, prey),
  );
  const { x, z } = walkTo(enemy, spot, speedOf(enemy) * SIDESTEP_PACE);

  return {
    ...enemy,
    x,
    z,
    heading: turnTowards(enemy.heading, headingTo({ x, z }, prey), LOOK_SHARE),
  };
}

function healthShareOf(enemy: Enemy): number {
  return enemy.health / fullHealthOf(enemy);
}

/** Who a healer helps now: the weakest one around it. It never heals twice in a row. */
export function findHurtFriend(enemy: Enemy, others: readonly Enemy[]): Enemy | null {
  if (!ENEMIES[enemy.kind].heals || enemy.lastAttack === "mend") {
    return null;
  }

  let weakest: Enemy | null = null;
  let least = MENDABLE_SHARE;

  for (const other of others) {
    const share = healthShareOf(other);
    const isNear = metersBetween(enemy, other) <= ATTACKS.mend.farthest;

    if (isPartner(enemy, other) && isNear && share < least) {
      weakest = other;
      least = share;
    }
  }

  return weakest;
}

/** The healer that somebody badly hurt runs to, or null when it stays in the fight. */
export function findShelter(enemy: Enemy, others: readonly Enemy[]): Enemy | null {
  const { heals, explodes } = ENEMIES[enemy.kind];

  if (heals || explodes || healthShareOf(enemy) > HURT_SHARE) {
    return null;
  }

  const healer = others.find(
    (other) =>
      ENEMIES[other.kind].heals &&
      isPartner(enemy, other) &&
      metersBetween(enemy, other) <= SHELTER_METERS,
  );

  return healer === undefined || metersBetween(enemy, healer) <= SHELTERED_METERS ? null : healer;
}
