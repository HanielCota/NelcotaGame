import { isPast } from "../../combat/action";
import { isHome } from "../../map/lands/lands";
import { STEP_SECONDS, stepsIn } from "../../time";
import { mostHealthOf, type Player } from "../player";

/** After a blow, nothing hurts for a moment. Any longer, and a group of enemies would miss most of its blows. */
export const SAFE_SECONDS_AFTER_BLOW = 0.35;

/**
 * Without a blow for a while, people catch their breath. In the field only up to half, so the ranch
 * still matters. The ranch also makes them wait, or nobody would ever fall in its training yard.
 */
export const RECOVERY = {
  waitSeconds: 5,
  field: { perSecond: 5, upToShare: 0.5 },
  ranch: { perSecond: 9, upToShare: 1 },
} as const;

/** How long a body takes to reach the ground. Only then somebody takes it to the campfire. */
export const FALL = { seconds: 1.05 } as const;

export function isFallen({ action }: Pick<Player, "action">): boolean {
  return action.kind === "fallen";
}

export function canRise({ action }: Pick<Player, "action">): boolean {
  return action.kind === "fallen" && isPast(action, FALL.seconds);
}

/** If a blow that lands now does something to them. */
export function canBeHurt(player: Pick<Player, "action" | "safeSteps">): boolean {
  return player.safeSteps === 0 && !isFallen(player);
}

/** The player after a blow, or the same one when nothing could hurt them. */
export function hurtPlayer(player: Player, damage: number): Player {
  if (!canBeHurt(player)) {
    return player;
  }

  const health = Math.max(player.health - damage, 0);

  return {
    ...player,
    health,
    safeSteps: stepsIn(SAFE_SECONDS_AFTER_BLOW),
    breathlessSteps: stepsIn(RECOVERY.waitSeconds),
    action: health === 0 ? { kind: "fallen", steps: 0 } : player.action,
    ailment: health === 0 ? null : player.ailment,
    barrier: health === 0 ? null : player.barrier,
    mirror: health === 0 ? null : player.mirror,
  };
}

/** The health of somebody after one more step. It never goes down here. */
export function recoverHealth(player: Player): number {
  const { health, breathlessSteps } = player;

  if (breathlessSteps > 0 || isFallen(player)) {
    return health;
  }

  const { perSecond, upToShare } = isHome(player) ? RECOVERY.ranch : RECOVERY.field;
  const recovered = Math.min(health + perSecond * STEP_SECONDS, mostHealthOf(player) * upToShare);

  return Math.max(health, recovered);
}
