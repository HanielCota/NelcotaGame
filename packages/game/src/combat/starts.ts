import { HERO_COMBAT } from "../balance/hero-combat";
import type { Command } from "../players/command";
import type { Player } from "../players/player";
import { isAbleTo } from "../players/vitals/ailments";
import { hasStaminaFor, spendStamina } from "../players/vitals/stamina";
import type { Foe } from "./foe";

/** The player at the beginning of what they asked for, or as they were when nothing can start. */
export function startMove(player: Player, asked: Command, foes: readonly Foe[]): Player {
  const { moves, prepare } = HERO_COMBAT[player.hero];
  const command = prepare?.(player, asked) ?? asked;
  const move = moves.find(
    ({ want, isReady, isFree = false }) =>
      command.wants.includes(want) &&
      isReady(player) &&
      isAbleTo(player, want) &&
      (isFree || hasStaminaFor(player, want)),
  );

  if (move === undefined) {
    return player;
  }

  const payer = move.isFree === true ? player : spendStamina(player, move.want);

  return move.start(payer, command, foes);
}
