import type { MatchEvent, Tally } from "@nelcota/game";
import type { Result } from "@nelcota/protocol";

import type { Seat } from "./seats/seat";

/** The coins of each account. One that plays in two windows of the same match still receives once. */
export function findPrizes(
  events: readonly MatchEvent[],
  seats: Iterable<Pick<Seat, "id" | "player">>,
): ReadonlyMap<string, number> {
  const paid = events.filter((event) => event.kind === "paid");
  const prizes = new Map<string, number>();

  // Almost every step pays nobody.
  if (paid.length === 0) {
    return prizes;
  }

  const players = new Map([...seats].map(({ id, player }) => [id, player]));

  for (const { who, coins } of paid) {
    const player = players.get(who);

    if (player !== undefined) {
      prizes.set(player, Math.max(prizes.get(player) ?? 0, coins));
    }
  }

  return prizes;
}

/** What each one who is still here did in a match that was won. */
export function describeResults(
  seats: readonly Pick<Seat, "id" | "nickname" | "hero" | "outfit">[],
  tallies: ReadonlyMap<string, Tally>,
): Result[] {
  return seats.flatMap(({ id, nickname, hero, outfit }) => {
    const tally = tallies.get(id);

    return tally === undefined
      ? []
      : [
          {
            id,
            nickname,
            hero,
            outfit,
            ...tally,
            damage: Math.round(tally.damage),
            care: Math.round(tally.care),
          },
        ];
  });
}
