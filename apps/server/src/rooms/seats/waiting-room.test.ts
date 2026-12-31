import { expect, test } from "bun:test";

import { createMatch, STANDING, stepsIn } from "@nelcota/game";
import type { ServerMessage, WaitingRoom } from "@nelcota/protocol";

import { Room } from "../room";
import type { Seat } from "./seat";

function enter(room: Room, messages: ServerMessage[], place: "ranch" | "lagoon" = "ranch"): Seat {
  const page = { send: (message: ServerMessage) => messages.push(message), close: () => undefined };
  const seat = room.enter({ player: "ana", nickname: "Ana", hero: "iceArcher", place }, page);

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

function castWhirlwind(match: ReturnType<typeof createMatch>, first: Seat): void {
  const [dummy] = match.readSurroundings().dummies;

  if (dummy === undefined) {
    throw new Error("No training dummy");
  }

  for (let step = 0; step < 200; step += 1) {
    const player = match.findPlayer(first.id);

    if (player === undefined || Math.hypot(player.x - dummy.x, player.z - dummy.z) < 1.5) {
      break;
    }

    match.command(first.id, {
      ...STANDING,
      walk: { x: dummy.x - player.x, z: dummy.z - player.z },
    });
    match.step();
  }

  match.command(first.id, {
    ...STANDING,
    target: { x: dummy.x, z: dummy.z },
    wants: ["whirlwind"],
  });

  for (let step = 0; step < 60 && match.readSurroundings().whirlwinds.length === 0; step += 1) {
    match.step();
  }
}

test("a whirlwind continues to belong to the previous occupant of a seat", () => {
  const match = createMatch();
  const room = new Room("ABCDEFGH", { createMatch: () => match });
  const first = enter(room, []);

  room.receive(first, { kind: "choose", hero: "swordswoman" });
  room.receive(first, { kind: "start" });

  castWhirlwind(match, first);
  room.leave(first);

  const next = enter(room, [], "lagoon");

  const hits = Array.from({ length: stepsIn(2) }, match.step)
    .flat()
    .filter((event) => event.kind === "hit");

  expect(next.slot).toBe(first.slot);
  expect(next.id).not.toBe(first.id);
  expect(hits.length).toBeGreaterThan(0);

  for (const hit of hits) {
    expect(hit).toMatchObject({ who: first.id, strike: "whirlwind", damage: 7 });
  }

  expect(match.findPlayer(next.id)?.power).toBe(0);
});
