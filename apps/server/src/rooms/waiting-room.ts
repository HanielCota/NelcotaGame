import { MAX_PLAYERS, type WaitingRoom } from "@nelcota/protocol";

import type { Seat } from "./room";

/** The number of each one is also where they stand while people gather. */
export const SEAT_IDS = Array.from({ length: MAX_PLAYERS }, (_, index) => `player-${index + 1}`);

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
