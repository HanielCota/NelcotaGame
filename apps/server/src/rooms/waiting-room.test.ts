import { expect, test } from "bun:test";

import { stepsIn } from "@nelcota/game";
import type { ServerMessage, WaitingRoom } from "@nelcota/protocol";

import { Room, type Seat } from "./room";

function enter(room: Room, messages: ServerMessage[]): Seat {
  const page = { send: (message: ServerMessage) => messages.push(message), close: () => undefined };
  const seat = room.enter(
    { player: "ana", nickname: "Ana", hero: "iceArcher", place: "ranch" },
    page,
  );

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

test("an unchanged waiting room reuses its description until a seat changes", () => {
  const room = new Room("ABCDEFGH");
  const messages: ServerMessage[] = [];
  const seat = enter(room, messages);

  for (let step = 0; step < stepsIn(1); step += 1) {
    room.advance();
  }

  seat.nickname = "Bia";
  room.advance();

  const seen: WaitingRoom[] = messages
    .filter((message) => message.kind === "waiting")
    .map((message) => message.room);

  expect(seen).toHaveLength(3);
  expect(seen[1]).toBe(seen[0]);
  expect(seen[2]?.seats[0]?.nickname).toBe("Bia");
  expect(seen[0]?.seats[0]?.nickname).toBe("Ana");
});
