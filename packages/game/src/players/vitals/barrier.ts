import type { Player } from "../player";

/** What takes the blows in the place of somebody, for a while. */
export interface Barrier {
  /** Who gave it, or null when somebody opened it for themselves. */
  readonly owner: string | null;
  /** The damage that it still takes. */
  readonly health: number;
  /** Steps until it is gone. */
  readonly steps: number;
}

/** Barriers never add up: the strongest one stays. The same player when the new one is weaker. */
export function coverPlayer(player: Player, barrier: Barrier): Player {
  const isWeaker = player.barrier !== null && player.barrier.health > barrier.health;

  return isWeaker ? player : { ...player, barrier };
}

/** What is left of it after one more step. */
export function stepBarrier(barrier: Barrier | null): Barrier | null {
  return barrier === null || barrier.steps <= 1 ? null : { ...barrier, steps: barrier.steps - 1 };
}

export interface HeldBlow {
  readonly player: Player;
  /** What the barrier took. */
  readonly held: number;
  /** What still gets to the body. */
  readonly left: number;
}

export function holdBlow(player: Player, damage: number): HeldBlow {
  const { barrier } = player;

  if (barrier === null) {
    return { player, held: 0, left: damage };
  }

  const held = Math.min(barrier.health, damage);
  const health = barrier.health - held;

  return {
    player: { ...player, barrier: health > 0 ? { ...barrier, health } : null },
    held,
    left: damage - held,
  };
}
