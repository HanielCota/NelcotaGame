import { blessedDamage } from "../../blessings/blessings";
import type { Player } from "../../players/player";
import { strongerAtNight } from "../axe/bat-night";
import { strongerWithLeaves } from "../leaves/leaf-guard";
import { strongerInStorm } from "../storm/storm-guard";
import { STRIKE_EFFECTS, type StrikeKind } from "../strikes";
import { damageWith } from "../upgrades";

/** The damage of a blow with everything that who gave it has. */
export function damageBy(
  player: Player | undefined,
  kind: StrikeKind,
  usual: number,
  chance: () => number,
): number {
  // Who left the match may still have an arrow flying in it.
  if (player === undefined) {
    return usual;
  }

  const { move } = STRIKE_EFFECTS[kind];
  const atNight = strongerAtNight(player, kind, usual);
  const now = strongerInStorm(player, kind, strongerWithLeaves(player, kind, atNight));
  const damage = move === null ? now : damageWith(player.levels[move], now);

  return blessedDamage(player, damage, chance);
}
