import { MAX_PLAYERS, type WaitingRoom } from "@nelcota/protocol";

import type { Seat } from "./room";

/** The number of each one is also where they stand while people gather. */
export const SLOTS = Array.from({ length: MAX_PLAYERS }, (_, index) => index);

/** Joining or leaving clears the previous room. With the same seats, only these fields can change. */
export function isUnchanged(room: WaitingRoom, seats: Iterable<Seat>): boolean {
  for (const seat of seats) {
    const previous = room.seats[seat.slot];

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
  return SLOTS.map((slot) => {
    const seat = seats.find((one) => one.slot === slot);

    if (seat === undefined) {
      return null;
    }

    const { id, nickname, hero, outfit, isReady, link } = seat;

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
