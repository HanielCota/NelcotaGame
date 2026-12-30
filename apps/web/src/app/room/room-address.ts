import { ROOM_PARAMETER } from "@nelcota/protocol";

/** Puts the room in the address of the page, or takes it away. Gives the address to invite friends with. */
export function writeRoomInAddress(room: string | null): string {
  const address = new URL(location.href);

  address.searchParams.delete(ROOM_PARAMETER);

  if (room !== null) {
    address.searchParams.set(ROOM_PARAMETER, room);
  }

  history.replaceState(null, "", address);
  address.hash = ""; // the place where this person is does not matter to who is invited

  return address.href;
}

/** What the address says about a room, which may not be the code of one. */
export function readInvite(): string | null {
  return new URLSearchParams(location.search).get(ROOM_PARAMETER);
}
