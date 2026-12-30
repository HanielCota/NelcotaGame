import { createMatch, type GroundPoint, type HeroKind, placePlayer } from "@nelcota/game";
import type { WaitingRoom } from "@nelcota/protocol";

import { ME, type ShownMatch, worldBetween } from "../match/shown-match";

export type Seats = WaitingRoom["seats"];

/** People who stand still in their places, drawn as a match where nothing happens. */
export function createLineup(): (
  seats: Seats,
  you: string,
  spots: readonly GroundPoint[],
) => ShownMatch {
  // The living cashews stay out: from this close, the ones behind the trees would show through.
  const start = createMatch().readSurroundings();
  const still = { ...start, enemies: [], friends: [] };
  const world = worldBetween({ before: still, after: still, share: 1, lag: 0 });

  return (seats, you, spots) => {
    const people = spots.flatMap((spot, index) => {
      const seat = seats[index];

      return seat === null || seat === undefined
        ? []
        : [
            {
              ...placePlayer(spot, seat.hero),
              id: seat.id,
              nickname: seat.nickname,
              isAway: seat.isAway,
              actionSeconds: 0,
            },
          ];
    });
    const me = people.find(({ id }) => id === you);

    return {
      ...world,
      player: me ?? { ...placePlayer(spots[0] ?? { x: 0, z: 0 }), actionSeconds: 0 },
      friends: people.filter(({ id }) => id !== you),
      events: [],
    };
  };
}

/** Without a room there is only the person of this page. */
export function seatOnly(hero: HeroKind): Seats {
  return [{ id: ME, nickname: "", hero, isHost: true, isReady: true, isAway: false }];
}
