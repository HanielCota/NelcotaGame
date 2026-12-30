import { ROOM_ALPHABET, ROOM_CODE_LENGTH } from "@nelcota/protocol";

import { log } from "../log";
import type { Payments } from "../profiles/payments";
import type { Upgrades } from "../profiles/upgrades";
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
  private readonly payments: Payments;
  private readonly upgrades: Pick<Upgrades, "readHero">;

  constructor(
    mostRooms: number,
    { payments, upgrades }: { payments: Payments; upgrades: Pick<Upgrades, "readHero"> },
  ) {
    this.mostRooms = mostRooms;
    this.payments = payments;
    this.upgrades = upgrades;
  }

  get count(): number {
    return this.rooms.size;
  }

  /** Null when the server is full. */
  open(isAlone: boolean): Room | null {
    if (this.rooms.size >= this.mostRooms) {
      return null;
    }

    const room = new Room(createCode(), {
      isAlone,
      onPrize: (players, coins) => {
        this.payments.promise(players, coins);
      },
      readLevels: this.upgrades.readHero,
    });

    this.rooms.set(room.code, room);
    log("room opened", { rooms: this.rooms.size });

    return room;
  }

  find(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  /** The room where each person is connected, by the id of their account. */
  findByPlayer(): Map<string, Room> {
    return new Map(
      [...this.rooms.values()].flatMap((room) =>
        room.players.map((player): [string, Room] => [player, room]),
      ),
    );
  }

  advance(): void {
    for (const room of this.rooms.values()) {
      this.advanceRoom(room);

      if (room.isOver) {
        this.rooms.delete(room.code);
        log("room ended", { rooms: this.rooms.size });
      }
    }
  }

  /** Pays the prizes of every match, also of who already left it. */
  pay(): void {
    const balances = this.payments.settle();

    if (balances.size === 0) {
      return;
    }

    for (const room of this.rooms.values()) {
      room.tellCoins(balances);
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
