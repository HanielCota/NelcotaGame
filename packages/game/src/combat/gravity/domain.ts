import type { Want } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import type { Player } from "../../players/player";
import type { StrikeKind } from "../strikes";

/** The blows of who hits something: the ground, a wall, or somebody else. */
const COLLISIONS: ReadonlySet<StrikeKind> = new Set([
  "bump",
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

/** The skills that start on the way down of their button, because they need no aim. */
const AT_ONCE: Readonly<Partial<Record<HeroKind, readonly Want[]>>> = {
  gravityMage: ["whirlwind", "dash", "skySword"],
  leafSwordsman: ["whirlwind", "form"],
  stormRunner: ["dash", "form"],
};

/** The skills that grow while their button is down, and leave when it goes up. */
const GROWS_WHILE_HELD: Readonly<Partial<Record<HeroKind, Want>>> = { stormRunner: "dash" };

/** If this move of this hero also needs to know when its button goes up. */
export function growsWhileHeld(hero: HeroKind, want: Want): boolean {
  return GROWS_WHILE_HELD[hero] === want;
}

/** If this move of this hero does not wait for its button to go up. */
export function startsAtOnce(hero: HeroKind, want: Want): boolean {
  return AT_ONCE[hero]?.includes(want) ?? false;
}
