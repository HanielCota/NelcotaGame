import type { Want } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import type { Player } from "../../players/player";
import type { StrikeKind } from "../strikes";

/** The blows of who hits something: the ground, a wall, or somebody else. */
const COLLISIONS: ReadonlySet<StrikeKind> = new Set([
  "slam",
  "hurl",
  "barrel",
  "wallCrash",
  "collapse",
]);

/** Who defeats somebody with a collision may lift somebody else at once. */
export function rewardCollision(
  players: Map<string, Player>,
  who: string,
  strike: StrikeKind,
): void {
  const player = players.get(who);

  if (player?.hero === "gravityMage" && COLLISIONS.has(strike)) {
    players.set(who, { ...player, waits: { ...player.waits, whirlwind: 0 } });
  }
}

/** If this move of this hero lasts for as long as its button is held. */
export function isHeldMove(hero: HeroKind, want: Want): boolean {
  return hero === "gravityMage" && want === "whirlwind";
}
