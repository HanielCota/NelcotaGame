import { MAX_PLAYERS, type WaitingRoom } from "@nelcota/protocol";

import type { Seat } from "./room";

/** The number of each one is also where they stand while people gather. */
export const SEAT_IDS = Array.from({ length: MAX_PLAYERS }, (_, index) => `player-${index + 1}`);

/** Joining or leaving clears the previous room. With the same seats, only these fields can change. */
export function isUnchanged(room: WaitingRoom, seats: Iterable<Seat>): boolean {
  for (const seat of seats) {
    const previous = room.seats[SEAT_IDS.indexOf(seat.id)];

    if (
      previous?.nickname !== seat.nickname ||
      previous.hero !== seat.hero ||
      previous.outfit !== seat.outfit ||
      previous.isReady !== seat.isReady ||
      previous.isAway !== (seat.link === null)
    ) {
      return false;
    }
  }

  return true;
}

/** The place of everybody while they gather, with null in the empty ones. */
export function describeSeats(
  seats: readonly Seat[],
  host: Seat | undefined,
): WaitingRoom["seats"] {
  return SEAT_IDS.map((id) => {
    const seat = seats.find((one) => one.id === id);

    if (seat === undefined) {
      return null;
    }

    const { nickname, hero, outfit, isReady, link } = seat;

    return {
      id,
      nickname,
      hero,
      outfit,
      isHost: seat === host,
      isReady,
      isAway: link === null,
    };
  });
}
