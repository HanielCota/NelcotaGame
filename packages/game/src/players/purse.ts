import type { MatchEvent } from "../match-event";
import type { Player } from "./player";

type Paid = Extract<MatchEvent, { kind: "paid" }>;

/** Everybody of the match gets the same, also who is on the ground. */
export function fillPurses(players: Map<string, Player>, coins: number): void {
  for (const [id, player] of players) {
    players.set(id, { ...player, purse: player.purse + coins });
  }
}

/** The coins leave the match, and nobody loses them anymore. */
export function payPurses(players: Map<string, Player>): Paid[] {
  return [...players].flatMap(([who, player]) => {
    const { purse: coins } = player;

    if (coins === 0) {
      return [];
    }

    players.set(who, { ...player, purse: 0 });

    return [{ kind: "paid", who, coins }];
  });
}
