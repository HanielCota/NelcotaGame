import { expect, test } from "bun:test";

import { createMatch, type Match, STANDING, type Tally } from "@nelcota/game";
import { readServerMessage, type SentMessage, STEPS_PER_STATE } from "@nelcota/protocol";

import { Room } from "./room";
import type { Link, Seat } from "./seats/seat";
import { NOW } from "./test-fighter";

/** Everything that one page heard, after the same trip that a message makes over the network. */
class FakePage implements Link {
  readonly messages: SentMessage[] = [];

  send(message: SentMessage): void {
    const received = readServerMessage(JSON.stringify(message));

    if (received === null) {
      throw new Error(`The page would refuse: ${JSON.stringify(message)}`);
    }

    this.messages.push(received);
  }

  close(): void {
    this.messages.push({ kind: "refused", reason: "noRoom" });
  }

  hear<Kind extends SentMessage["kind"]>(kind: Kind): Extract<SentMessage, { kind: Kind }>[] {
    return this.messages.filter(
      (message): message is Extract<SentMessage, { kind: Kind }> => message.kind === kind,
    );
  }
}

const TALLY: Tally = { damage: 1234.6, defeats: 38, falls: 2, care: 87.4, coins: 1500 };

/** A match that is won when the test says so. */
class WonMatch {
  isWon = false;

  readonly open = (): Match => ({
    ...createMatch(3),
    readResults: () => (this.isWon ? new Map([["player-1", TALLY]]) : null),
  });
}

function enter(room: Room, page: FakePage, nickname: string): Seat {
  const player = nickname.toLowerCase();
  const seat = room.enter({ player, place: "ranch", hero: "swordswoman", nickname }, page);

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

function win(isAlone = false): { room: Room; ana: FakePage; seat: Seat; match: WonMatch } {
  const match = new WonMatch();
  const room = new Room("ABCDEFGH", { isAlone, createMatch: match.open });
  const ana = new FakePage();
  const seat = enter(room, ana, "Ana");

  room.receive(seat, { kind: "start" });
  room.advance();
  expect(ana.hear("won")).toEqual([]);

  match.isWon = true;
  room.receive(seat, {
    kind: "play",
    seen: NOW,
    commands: [STANDING],
  });
  room.advance();

  return { room, ana, seat, match };
}

const RESULT = {
  ...TALLY,
  id: "player-1",
  nickname: "Ana",
  hero: "swordswoman",
  outfit: null,
  damage: 1235,
  care: 87,
} as const;

test("everybody hears once what each one did in the match that they won", () => {
  const { room, ana } = win();

  room.advance();
  room.advance();

  expect(ana.hear("won")).toEqual([{ kind: "won", results: [RESULT] }]);
});

test("who comes back after the victory hears the results again", () => {
  const { room, seat } = win();
  const page = new FakePage();

  seat.link = null;
  room.comeBack({ ticket: seat.ticket, player: "ana" }, page);

  expect(page.hear("won")).toHaveLength(1);
});

test("who opens the page again after the victory hears the results too", () => {
  const { room, seat } = win();
  const page = new FakePage();

  room.closePage(seat);
  enter(room, page, "Ana");

  expect(page.hear("won")).toEqual([{ kind: "won", results: [RESULT] }]);
});

test("each match of a room has its own number, which is also the one of who waits for it", () => {
  const { room, ana, seat } = win();
  const numberFor = (): number | undefined => {
    const page = new FakePage();

    seat.link = null;
    room.comeBack({ ticket: seat.ticket, player: "ana" }, page);

    return page.hear("welcome").at(-1)?.match;
  };

  expect([ana.hear("welcome").at(-1)?.match, numberFor()]).toEqual([0, 0]);

  room.receive(seat, { kind: "again" });
  expect(numberFor()).toBe(1);

  const page = new FakePage();

  enter(room, page, "Bia");
  room.advance();
  expect(page.hear("waiting").at(-1)?.match).toBe(1);
});

test("after the victory anybody calls everybody back to the room, where nobody is ready", () => {
  const { room, ana, match } = win();
  const bia = new FakePage();
  const other = enter(room, bia, "Bia");

  room.receive(other, { kind: "ready", isReady: true });
  room.receive(other, { kind: "again" });
  room.advance();

  expect(room.isPlaying).toBe(false);
  expect(
    ana
      .hear("waiting")
      .at(-1)
      ?.room.seats.map((one) => one?.isReady),
  ).toEqual([false, false, undefined, undefined]);

  match.isWon = false;
  ana.messages.length = 0;
  room.receive(other, { kind: "ready", isReady: true });
  room.receive({ ...other }, { kind: "start" }); // only the host may
  expect(room.isPlaying).toBe(false);
});

test("the next match of the same room starts from the beginning", () => {
  const { room, ana, seat, match } = win();

  room.receive(seat, { kind: "again" });
  match.isWon = false;
  ana.messages.length = 0;
  room.receive(seat, { kind: "start" });

  for (let step = 0; step < STEPS_PER_STATE; step += 1) {
    room.advance();
  }

  expect(room.isPlaying).toBe(true);
  expect(ana.hear("state").at(-1)?.state.defeatedBosses).toEqual([]);
  expect(ana.hear("won")).toEqual([]);
});

test("late lobby commands do not change the hero or readiness during a match", () => {
  const room = new Room("ABCDEFGH");
  const seat = enter(room, new FakePage(), "Ana");

  room.receive(seat, { kind: "start" });
  room.receive(seat, { kind: "choose", hero: "paperAngel" });
  room.receive(seat, { kind: "ready", isReady: true });

  expect(seat.hero).toBe("swordswoman");
  expect(seat.isReady).toBe(false);
});

test("nobody ends a match that was not won", () => {
  const room = new Room("ABCDEFGH");
  const seat = enter(room, new FakePage(), "Ana");

  room.receive(seat, { kind: "start" });
  room.receive(seat, { kind: "again" });

  expect(room.isPlaying).toBe(true);
});

test("a match alone stays won until its person leaves it", () => {
  const { room, ana, seat } = win(true);

  room.receive(seat, { kind: "again" });

  expect(ana.hear("won")).toHaveLength(1);
  expect(room.isPlaying).toBe(true);
});
