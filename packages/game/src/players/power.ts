import { blessedPower } from "../blessings/blessings";
import { isInNight } from "../combat/axe/bat-night";
import { richerWithPride } from "../combat/leaves/leaf-guard";
import type { MatchEvent } from "../match-event";
import { gainPower, hasFullPower, type Player } from "./player";

export interface Gain {
  readonly power: number;
  /** What the same move already gave, when it gives a little at a time. */
  readonly before?: number;
}

/** What a blow gives to the strongest move of who struck. */
export function gatherPower(
  players: Map<string, Player>,
  who: string,
  { power, before }: Gain,
  events: MatchEvent[],
): void {
  const player = players.get(who);

  // Who left the match may still have a wind blowing in it.
  if (player === undefined || power === 0 || hasFullPower(player) || isInNight(player)) {
    return;
  }

  const stronger = gainPower(player, richerWithPride(player, blessedPower(player, power, before)));

  players.set(who, stronger);

  if (hasFullPower(stronger)) {
    events.push({ kind: "powerFull", who });
  }
}
