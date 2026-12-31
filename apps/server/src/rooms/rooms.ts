import type { HeroKind, Kit } from "@nelcota/game";
import { ROOM_ALPHABET, ROOM_CODE_LENGTH } from "@nelcota/protocol";

import { log } from "../log";
import type { Payments } from "../profiles/payments";
import type { Shop } from "../profiles/shop";
import type { Upgrades } from "../profiles/upgrades";
import { Room } from "./room";

/** As many simultaneous rooms as pages that may follow the same account's friends. */
const MOST_ROOMS_EACH = 5;

/** The code is what opens a room, so it cannot be guessed. The alphabet has 32 signs: no bias. */
function createCode(): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(ROOM_CODE_LENGTH)),
    (value) => ROOM_ALPHABET[value % ROOM_ALPHABET.length],
  ).join("");
}

/** What the accounts of who plays have, and receive or spend in the matches. */
interface Belongings {
  readonly payments: Payments;
  readonly upgrades: Pick<Upgrades, "readHero">;
  readonly shop: Pick<Shop, "read" | "drink">;
}

/** Every room of the server. */
export class Rooms {
  private readonly rooms = new Map<string, Room>();
  private readonly mostRooms: number;
  private readonly belongings: Belongings;

  constructor(mostRooms: number, belongings: Belongings) {
    this.mostRooms = mostRooms;
    this.belongings = belongings;
  }

  get count(): number {
    return this.rooms.size;
  }

  /** Null when the server is full. */
  open(isAlone: boolean, player: string): Room | null {
    if (this.rooms.size >= this.mostRooms) {
      return null;
    }

    const occupied = this.rooms.values().filter((room) => room.expects(player));

    if (occupied.take(MOST_ROOMS_EACH).toArray().length >= MOST_ROOMS_EACH) {
      return null;
    }

    let code = createCode();

    while (this.rooms.has(code)) {
      code = createCode();
    }

    const room = new Room(code, {
      isAlone,
      onPrize: (player, coins) => {
        this.belongings.payments.promise([player], coins);
      },
      readKit: (player, hero) => this.readKit(player, hero),
      onDrink: (player) => this.countDrink(player),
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
    const balances = this.belongings.payments.settle();

    if (balances.size === 0) {
      return;
    }

    for (const room of this.rooms.values()) {
      room.tellCoins(balances);
    }
  }

  private readKit(player: string, hero: HeroKind): Kit {
    const { upgrades, shop } = this.belongings;
    const { drinks, worn } = shop.read(player);

    return { levels: upgrades.readHero(player, hero), outfit: worn[hero], drinks };
  }

  /** The same bag goes to every match of an account, so all of them know what is left in it. */
  private countDrink(player: string): number | null {
    const left = this.belongings.shop.drink(player);

    for (const room of this.rooms.values()) {
      room.restock(player, left ?? 0);
    }

    return left;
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
