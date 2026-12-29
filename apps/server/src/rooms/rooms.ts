import { ROOM_ALPHABET, ROOM_CODE_LENGTH } from "@nelcota/protocol";

import { log } from "../log";
import { Room } from "./room";

/** The code is what opens a room, so it cannot be guessed. The alphabet has 32 signs: no bias. */
function createCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH)),
    (value) => ROOM_ALPHABET[value % ROOM_ALPHABET.length],
  ).join("");
}

/** Every room of the server. */
export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly mostRooms: number;

  constructor(mostRooms: number) {
    this.mostRooms = mostRooms;
  }

  get count(): number {
    return this.rooms.size;
  }

  /** Null when the server is full. */
  open(): Room | null {
    if (this.rooms.size >= this.mostRooms) {
      return null;
    }

    const room = new Room(createCode());

    this.rooms.set(room.code, room);
    log("room opened", { rooms: this.rooms.size });

    return room;
  }

  find(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  advance(): void {
    for (const room of this.rooms.values()) {
      this.advanceRoom(room);

      if (room.isEmpty) {
        this.rooms.delete(room.code);
        log("room ended", { rooms: this.rooms.size });
      }
    }
  }

  /** An error in one match never stops the others. */
  private advanceRoom(room: Room): void {
    try {
      room.advance();
    } catch (error) {
      console.error(error);
      room.close();
    }
  }
}
