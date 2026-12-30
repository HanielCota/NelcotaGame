import type { Call } from "@nelcota/protocol";

import type { Room } from "../rooms/room";

/** What a call needs to know about the room that it brings to. */
export type CalledRoom = Pick<Room, "code" | "expects">;

/** Who calls whom to a room. A page forgets everything when it is opened again, so they stay here. */
export class Calls {
  /** The room that each friend called to, by who was called, in the order of the calls. */
  private readonly received = new Map<string, Map<string, CalledRoom>>();

  add(from: string, who: string, room: CalledRoom): void {
    const calls = this.received.get(who) ?? new Map<string, CalledRoom>();

    calls.delete(from); // the last call goes to the end
    calls.set(from, room);
    this.received.set(who, calls);
  }

  /** False when there was no call. */
  end(from: string, who: string): boolean {
    const calls = this.received.get(who);
    const wasCalling = calls?.delete(from) ?? false;

    if (calls?.size === 0) {
      this.received.delete(who);
    }

    return wasCalling;
  }

  list(who: string): Call[] {
    return [...(this.received.get(who) ?? [])].map(([from, { code }]) => ({ from, room: code }));
  }

  /** Ends the calls of who left the room, and to who is already in it. Tells who lost one. */
  endOld(rooms: ReadonlyMap<string, CalledRoom>): Set<string> {
    const old = [...this.received].flatMap(([who, calls]) =>
      [...calls]
        .filter(([from, room]) => !room.expects(from) || rooms.get(who) === room)
        .map(([from]) => ({ from, who })),
    );

    for (const { from, who } of old) {
      this.end(from, who);
    }

    return new Set(old.map(({ who }) => who));
  }
}
