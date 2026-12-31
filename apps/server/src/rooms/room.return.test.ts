import { beforeEach, expect, test } from "bun:test";

import { createMatch, type MatchEvent, stepsIn } from "@nelcota/game";
import { AWAY_SECONDS } from "@nelcota/protocol";

import { Room } from "./room";
import type { Seat } from "./seats/seat";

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

test("a closed room cannot be revived by an old page or another visit", () => {
  const seat = enter("ana");

  room.receive(seat, { kind: "start" });
  room.close();
  room.closePage(seat);
  room.advance();

  expect(room.isOver).toBe(true);
  expect(room.isPlaying).toBe(false);
  expect(room.comeBack(seat, { send: () => undefined, close: () => undefined })).toBeNull();
  expect(
    room.enter(
      { player: "bia", place: "ranch", hero: "swordswoman", nickname: "Bia" },
      { send: () => undefined, close: () => undefined },
    ),
  ).toBeNull();
});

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
  room.close();

  expect([room.isOver, room.expects("ana")]).toEqual([true, false]);
});

test("still waits for who is opening the page when the last one here says goodbye", () => {
  const bia = enter("bia");

  room.closePage(enter("ana"));
  advance(stepsIn(1));
  room.leave(bia);
  advance(stepsIn(AWAY_SECONDS - 1) - 1);

  expect([room.isOver, room.expects("ana")]).toEqual([false, true]);

  advance(1);

  expect(room.isOver).toBe(true);
});

/** What the match hears about each one who enters again, and a way to pay them. */
function openPaying(): { traces: unknown[]; pay: (...names: string[]) => void } {
  const traces: unknown[] = [];
  const paid: MatchEvent[] = [];

  room = new Room("ABCDEFGH", {
    createMatch() {
      const match = createMatch();

      return {
        ...match,
        step: () => [...match.step(), ...paid.splice(0)],
        recall(id, trace) {
          traces.push(trace);
          match.recall(id, trace);
        },
      };
    },
  });

  return {
    traces,
    pay(...names) {
      paid.push(...names.map((who) => ({ kind: "paid", who, coins: 90 }) as const));
      room.advance();
    },
  };
}

test("an account that was paid in one window finds nothing to receive in the other", () => {
  const { traces, pay } = openPaying();
  const first = enter("ana");
  const second = enter("ana");

  room.receive(second, { kind: "ready", isReady: true });
  room.receive(first, { kind: "start" });
  room.closePage(second);
  pay(first.id);
  enter("ana");

  expect(traces).toEqual([null]);
});

test("opening the page again gives nobody a new life in the match", () => {
  const { traces } = openPaying();
  const bia = enter("bia");
  const ana = enter("ana");

  room.receive(ana, { kind: "ready", isReady: true });
  room.receive(bia, { kind: "start" });
  room.closePage(ana);
  enter("ana");
  enter("caio");

  expect(traces).toMatchObject([{ player: { hero: "swordswoman" } }, null]);
});
