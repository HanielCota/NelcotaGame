import { metersBetween } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { type AttackKind, ATTACKS, isWithin } from "../attacks/attacks";
import { type Aimer, type Prey, targetOf } from "../attacks/choose-attack";
import type { Enemy } from "../enemy";
import { chaseMetersOf, isInsideLeash } from "../leash";
import { ENEMIES, outburstOf } from "../traits";
import { attacksOf } from "./anger";
import { nextInOutburst, OUTBURST_WAIT_SECONDS } from "./outburst";
import { feetOf } from "./walk";

/** One in this many attacks of a boss goes to who fights it from the farthest. */
const FAR_TURN = 3;

/** The closest person inside this distance, unless they are too far from its tree. */
export function findPrey(enemy: Enemy, preys: readonly Prey[], meters: number): Prey | null {
  let nearest: Prey | null = null;
  let nearestMeters = meters;

  for (const prey of preys) {
    const away = metersBetween(enemy, prey);

    if (away < nearestMeters && isInsideLeash(enemy, prey)) {
      nearest = prey;
      nearestMeters = away;
    }
  }

  return nearest;
}

/** Who a boss goes after now, so a group cannot leave all the danger to who is closest to it. */
export function pickPrey(enemy: Enemy, preys: readonly Prey[]): Prey | null {
  const nearest = findPrey(enemy, preys, chaseMetersOf(enemy));

  if (
    !ENEMIES[enemy.kind].isBoss ||
    preys.length < 2 ||
    enemy.attacksDone % FAR_TURN !== FAR_TURN - 1
  ) {
    return nearest;
  }

  const inReach = preys
    .filter((prey) => isInsideLeash(enemy, prey))
    .filter((prey) =>
      attacksOf(enemy).some((attack) => isWithin(attack, metersBetween(enemy, prey))),
    )
    .toSorted((one, other) => metersBetween(enemy, other) - metersBetween(enemy, one));

  return inReach[0] ?? nearest;
}

export function aimerOf(enemy: Enemy): Aimer {
  return { x: enemy.x, z: enemy.z, feet: feetOf(enemy) };
}

/** Announces an attack against somebody. */
export function announce(enemy: Enemy, attack: AttackKind, prey: Prey, left: number): Enemy {
  const { x, z } = enemy;

  return {
    ...enemy,
    lastAttack: attack,
    action: {
      kind: "windup",
      steps: 0,
      attack,
      from: { x, z },
      target: targetOf(attack, aimerOf(enemy), prey),
      left,
    },
  };
}

/** An attack of its great moment, which goes to the middle of its place and not to somebody. */
export function announceAtHome(enemy: Enemy, attack: AttackKind): Enemy {
  return announce(enemy, attack, enemy.home, 0);
}

/**
 * Takes advantage of what its last attack left on somebody, without a rest before it. Null when that
 * left nothing on anybody.
 */
export function punish(enemy: Enemy, preys: readonly Prey[]): Enemy | null {
  const { kind, action, lastAttack } = enemy;
  const { punishes } = ENEMIES[kind];
  const isFree = action.kind === "rest" || action.kind === "chase";

  if (!isFree || punishes === null || lastAttack === null) {
    return null;
  }

  const hurt = preys.filter(({ ailment }) => ailment === punishes.ailment);
  const prey =
    ATTACKS[lastAttack].ailment === punishes.ailment ? findPrey(enemy, hurt, Infinity) : null;

  return prey === null
    ? null
    : announce({ ...enemy, attacksDone: enemy.attacksDone + 1 }, punishes.attack, prey, 0);
}

/** Goes on with its great moment, or rests from it. */
export function goOnWithOutburst(enemy: Enemy, attack: AttackKind): Enemy {
  const next = nextInOutburst(enemy, attack);

  if (next !== null) {
    return announceAtHome(enemy, next);
  }

  return {
    ...enemy,
    outburstWait: stepsIn(OUTBURST_WAIT_SECONDS),
    action: { kind: "tired", steps: 0, seconds: outburstOf(enemy.kind)?.tiredSeconds ?? 0 },
  };
}
