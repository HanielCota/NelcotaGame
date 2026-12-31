import { expect, test } from "bun:test";

import { createMatch, type Match, NO_KIT, type OutfitName, type TakeDrink } from "@nelcota/game";
import type { ServerMessage } from "@nelcota/protocol";

import { Room } from "./room";
import type { Link, Seat } from "./seats/seat";

class FakePage implements Link {
  readonly messages: ServerMessage[] = [];

  send(message: ServerMessage): void {
    this.messages.push(message);
  }

  close(): void {
    this.messages.length = 0;
  }

  /** What each person of the room wears, before the match. */
  readOutfits(): (OutfitName | null | undefined)[] {
    const waiting = this.messages.filter((message) => message.kind === "waiting").at(-1);

    return waiting?.room.seats.map((seat) => seat?.outfit) ?? [];
  }
}

function enter(room: Room, page: FakePage, player: string): Seat {
  const seat = room.enter({ player, place: "ranch", hero: "swordswoman", nickname: player }, page);

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

test("a solo match reads the account only once for the seat and the first state", () => {
  let reads = 0;
  const room = new Room("ABCDEFGH", {
    isAlone: true,
    readKit() {
      reads += 1;

      return { ...NO_KIT, drinks: 2, outfit: "saoJoao" };
    },
  });
  const page = new FakePage();
  const seat = enter(room, page, "ana");

  expect(reads).toBe(1);
  expect(seat.outfit).toBe("saoJoao");
  expect(page.messages.at(-1)).toMatchObject({
    kind: "state",
    state: { player: { outfit: "saoJoao", drinks: 2 } },
  });
});

test("the others see the new clothes as soon as somebody chooses their hero again", () => {
  let outfit: OutfitName | null = null;
  const room = new Room("ABCDEFGH", { readKit: () => ({ ...NO_KIT, outfit }) });
  const page = new FakePage();
  const ana = enter(room, page, "ana");

  room.advance();
  expect(page.readOutfits()).toEqual([null, undefined, undefined, undefined]);

  outfit = "saoJoao";
  room.receive(ana, { kind: "choose", hero: "swordswoman" });
  room.advance();
  expect(page.readOutfits()).toEqual(["saoJoao", undefined, undefined, undefined]);
});

test("each drink is counted for its own person, and the match hears how many are left", () => {
  const drunk: string[] = [];
  const restocked: [string, number][] = [];
  const requests = ["player-2"];
  const openMatch = (takeDrink: TakeDrink): Match => ({
    ...createMatch(),
    step() {
      for (const id of requests.splice(0)) {
        expect(takeDrink(id)).toBe(0);
      }

      return [];
    },
    restock: (id, drinks) => {
      restocked.push([id, drinks]);
    },
  });
  const room = new Room("ABCDEFGH", {
    createMatch: openMatch,
    onDrink: (player) => {
      drunk.push(player);
      room.restock(player, 0);

      return 0;
    },
  });
  const ana = enter(room, new FakePage(), "ana");
  const bia = enter(room, new FakePage(), "bia");

  room.receive(bia, { kind: "ready", isReady: true });
  room.receive(ana, { kind: "start" });
  room.advance();
  room.advance();

  expect(drunk).toEqual(["bia"]);
  expect(restocked).toEqual([["player-2", 0]]);
});

test("a blessing is chosen only for who asked, and only during a match", () => {
  const chosen: string[][] = [];
  const room = new Room("ABCDEFGH", {
    createMatch: () => ({
      ...createMatch(),
      bless: (id, blessing) => {
        chosen.push([id, blessing]);
      },
    }),
  });
  const ana = enter(room, new FakePage(), "ana");
  const bia = enter(room, new FakePage(), "bia");

  room.receive(bia, { kind: "bless", blessing: "fury" });
  room.receive(bia, { kind: "ready", isReady: true });
  room.receive(ana, { kind: "start" });
  room.receive(bia, { kind: "bless", blessing: "luck" });

  expect(chosen).toEqual([["player-2", "luck"]]);
});
