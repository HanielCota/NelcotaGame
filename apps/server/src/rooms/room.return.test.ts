import { beforeEach, expect, test } from "bun:test";

import { stepsIn } from "@nelcota/game";
import { AWAY_SECONDS } from "@nelcota/protocol";

import { Room, type Seat } from "./room";

/* Who the room waits for, which is what keeps the calls to it. */

let room: Room;

beforeEach(() => {
  room = new Room("ABCDEFGH");
});

function enter(player: string): Seat {
  const link = { send: () => undefined, close: () => undefined };
  const seat = room.enter({ place: "ranch", hero: "swordswoman", nickname: player, player }, link);

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

function advance(steps: number): void {
  for (let step = 0; step < steps; step += 1) {
    room.advance();
  }
}

test("expects who is here, and nobody else", () => {
  enter("ana");

  expect([room.expects("ana"), room.expects("bia")]).toEqual([true, false]);
});

test("expects who closed the page for a while, also when somebody else stays", () => {
  enter("bia");
  room.closePage(enter("ana"));
  advance(stepsIn(AWAY_SECONDS) - 1);

  expect(room.expects("ana")).toBe(true);

  advance(1);

  expect([room.expects("ana"), room.expects("bia")]).toEqual([false, true]);
});

test("does not expect who opened the page again and then said goodbye", () => {
  enter("bia");
  room.closePage(enter("ana"));
  room.leave(enter("ana"));

  expect(room.expects("ana")).toBe(false);
});

test("expects nobody after it ended", () => {
  const bia = enter("bia");

  room.closePage(enter("ana"));
  advance(1);
  room.leave(bia);

  expect([room.isOver, room.expects("ana")]).toEqual([true, false]);
});
