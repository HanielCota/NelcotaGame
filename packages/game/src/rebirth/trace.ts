import type { Phase } from "../phase";
import { mostHealthOf, type Player } from "../players/player";
import { isFallen } from "../players/vitals/health";

/** How somebody left a match. Going out and coming back is not a way to stand up again. */
export interface Trace {
  readonly phase: Phase;
  readonly losses: number;
  readonly player: Player;
}

/** Who has just come back, as they were in this same try of the phase. Another one forgets it. */
export function followTrace(
  arrived: Player,
  { player: before, ...left }: Trace,
  { phase, losses }: Omit<Trace, "player">,
): Player {
  if (left.phase !== phase || left.losses !== losses) {
    return arrived;
  }

  const { rebirths, purse, x, z, action } = before;

  if (isFallen(before)) {
    return { ...arrived, rebirths, purse, x, z, action, health: 0 };
  }

  return {
    ...arrived,
    rebirths,
    purse,
    health: Math.min(arrived.health, mostHealthOf(before)),
  };
}
