import { HERO_COMBAT } from "../../balance/hero-combat";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { type Foe, gapTo } from "../foe";

type Attacker = Pick<Player, "x" | "z" | "hero" | "form">;

/** The same attack chooses the target and checks the distance, including after a change of stage. */
function attackOf({ hero, form }: Attacker) {
  const { attack, throwing } = HERO_COMBAT[hero];

  return throwing !== undefined && form !== null && form.stage !== "katana" ? throwing : attack;
}

export function canAttackReach(from: Attacker, foe: Foe): boolean {
  return gapTo(from, foe) < attackOf(from).meters;
}

export function foeOfAttack(
  player: Attacker & Pick<Player, "heading">,
  command: Command,
  foes: readonly Foe[],
): Foe | null {
  const { find, meters } = attackOf(player);
  const foe = find(player, command, foes);

  return foe !== undefined && gapTo(player, foe) < meters ? foe : null;
}
