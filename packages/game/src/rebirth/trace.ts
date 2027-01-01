import { keepRebuildWait } from "../combat/paper/paper-body";
import type { Phase } from "../phase";
import type { Player } from "../players/player";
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

  const { rebirths, sapped, purse, x, z, action } = before;

  if (isFallen(before)) {
    return { ...arrived, rebirths, sapped, purse, x, z, action, health: 0 };
  }

  return keepRebuildWait(
    { ...arrived, rebirths, sapped, purse, health: Math.min(arrived.health, before.health) },
    before,
  );
}
