import { expect, test } from "bun:test";

import { type Command, STANDING, stepsIn } from "@nelcota/game";
import {
  AWAY_SECONDS,
  type MatchState,
  readServerMessage,
  type ServerMessage,
} from "@nelcota/protocol";

import { type Link, Room, type Seat } from "./room";
import { fight, NOW } from "./test-fighter";

const ANA = { player: "ana", place: "crossroads", hero: "swordswoman", nickname: "Ana" } as const;

class FakePage implements Link {
  readonly messages: ServerMessage[] = [];

  get states(): MatchState[] {
    return this.messages.flatMap((message) => (message.kind === "state" ? [message.state] : []));
  }

  get lastState(): MatchState {
    const state = this.states.at(-1);

    if (state === undefined) {
      throw new Error("The page received no state.");
    }

    return state;
  }

  send(message: ServerMessage): void {
    const received = readServerMessage(JSON.stringify(message));

    if (received === null) {
      throw new Error(`The page would refuse: ${JSON.stringify(message)}`);
    }

    this.messages.push(received);
  }

  close(): void {
    this.messages.length = 0;
  }
}

function enter(room: Room, page: FakePage, player = "ana"): Seat {
  const seat = room.enter({ ...ANA, player }, page);

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

function play(room: Room, seat: Seat, steps: number, choose: () => Command = () => STANDING): void {
  for (let step = 0; step < steps; step += 1) {
    room.receive(seat, { kind: "play", seen: NOW, commands: [choose()] });
    room.advance();
  }
}

function wait(room: Room, steps: number): void {
  for (let step = 0; step < steps; step += 1) {
    room.advance();
  }
}

test("the match starts at once, and nobody else enters it", () => {
  const room = new Room("ABCDEFGH", { isAlone: true });
  const page = new FakePage();

  enter(room, page);

  expect(page.messages.map(({ kind }) => kind)).toEqual(["welcome", "state"]);
  expect(room.isFull).toBe(true);
  expect(room.enter({ ...ANA, player: "bia" }, new FakePage())).toBeNull();
  expect(room.players).toEqual([]); // no friend can be told to come
});

test("the match waits while the page is stopped, and goes on when it comes back", () => {
  const room = new Room("ABCDEFGH", { isAlone: true });
  const page = new FakePage();
  const seat = enter(room, page);

  play(room, seat, stepsIn(1));
  wait(room, stepsIn(2)); // it notices the silence

  const stopped = page.lastState;
  const heard = page.states.length;

  wait(room, stepsIn(60));

  expect(page.lastState).toEqual({ ...stopped, events: [] });
  expect(page.states.length - heard).toBe(60); // the page still knows that the server is there

  play(room, seat, stepsIn(1));

  expect(page.lastState.step).toBeGreaterThan(stopped.step + stepsIn(0.9));
});

test("who lost the connection finds the match as it was, and after a while it ends", () => {
  const room = new Room("ABCDEFGH", { isAlone: true });
  const seat = enter(room, new FakePage());

  play(room, seat, stepsIn(1));
  seat.link = null;
  wait(room, stepsIn(AWAY_SECONDS / 2));

  const page = new FakePage();

  expect(room.comeBack(seat, page)).toBe(seat);
  wait(room, stepsIn(2));
  expect(page.lastState.step).toBeLessThan(stepsIn(2));

  seat.link = null;
  wait(room, stepsIn(AWAY_SECONDS) + 2);

  expect(room.isOver).toBe(true);
});

test("a page that closes ends the match, because nobody has an invite to it", () => {
  const room = new Room("ABCDEFGH", { isAlone: true });

  room.closePage(enter(room, new FakePage()));

  expect(room.isOver).toBe(true);
});

test("each defeat pays everybody of the match, and an account in two places only once", () => {
  const prizes: { players: string[]; coins: number }[] = [];
  const room = new Room("ABCDEFGH", {
    onPrize: (players, coins) => {
      prizes.push({ players: [...players], coins });
    },
  });
  const page = new FakePage();
  const ana = enter(room, page);
  const again = enter(room, new FakePage());
  const bia = enter(room, new FakePage(), "bia");

  for (const seat of [ana, again, bia]) {
    room.receive(seat, { kind: "ready", isReady: true });
  }

  room.receive(ana, { kind: "start" });
  bia.link = null; // who lost the connection still belongs to the match

  play(room, ana, stepsIn(0.1)); // until the page sees where the enemies are
  play(room, ana, stepsIn(AWAY_SECONDS / 2), () => fight(page.lastState));
  play(room, ana, stepsIn(0.1)); // until the page hears about the last ones

  // One blow may defeat more than one, and then their coins come together.
  const earned = page.states
    .flatMap(({ events }) => events)
    .filter((event) => event.kind === "defeated")
    .reduce((sum, { coins }) => sum + coins, 0);

  expect(earned).toBeGreaterThan(0);
  expect(prizes.reduce((sum, { coins }) => sum + coins, 0)).toBe(earned);
  expect(prizes.filter(({ players }) => players.join() !== "ana,bia")).toEqual([]);
});

test("the new coins are told only to who received them", () => {
  const room = new Room("ABCDEFGH");
  const [anaPage, biaPage] = [new FakePage(), new FakePage()];

  enter(room, anaPage);
  enter(room, biaPage, "bia");
  room.tellCoins(new Map([["ana", 12]]));

  expect(anaPage.messages.at(-1)).toEqual({ kind: "coins", coins: 12 });
  expect(biaPage.messages.map(({ kind }) => kind)).not.toContain("coins");
});
