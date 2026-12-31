import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";

import { createMatch } from "@nelcota/game";
import type { MatchState, WaitingRoom } from "@nelcota/protocol";

import type { connectToRoom } from "../../network/connection";
import { RoomVisit } from "./room-visit";

type Listener = Parameters<typeof connectToRoom>[2];

const ROOM = "ABCDEFGH";
const WAITING: WaitingRoom = { seats: [null, null, null, null], canStart: false };

let server: Listener;
let told: string[];

beforeAll(() => {
  Reflect.set(globalThis, "location", new URL("http://localhost/"));
  Reflect.set(globalThis, "history", { replaceState: () => undefined });
});

afterAll(() => {
  Reflect.deleteProperty(globalThis, "location");
  Reflect.deleteProperty(globalThis, "history");
});

/** Enters a room whose server is the test itself. */
beforeEach(() => {
  told = [];

  const tell = (what: string) => (): void => {
    told.push(what);
  };

  const visit = new RoomVisit(
    { room: ROOM, isAlone: false, readHero: () => "swordswoman" },
    {
      onWelcome: () => undefined,
      onWaiting: tell("waiting"),
      onMatch: tell("match"),
      onCompany: () => undefined,
      onWon: tell("won"),
      onCoins: () => undefined,
      onTalk: () => undefined,
      onTrouble: () => undefined,
      onEnd: () => undefined,
    },
    (_, __, listener) => {
      server = listener;

      return { readPing: () => null, send: () => true, leave: () => undefined };
    },
  );

  expect(visit.send({ kind: "again" })).toBe(true);
});

function welcome(match: number): void {
  server.onWelcome({ kind: "welcome", room: ROOM, ticket: crypto.randomUUID(), you: "ana", match });
}

function createState(): MatchState {
  const match = createMatch();

  match.join("ana", "ranch", "swordswoman");

  const player = match.findPlayer("ana");

  if (player === undefined) {
    throw new Error("Ana is not in the match");
  }

  const own = { step: 0, done: 0, early: 0, player, presses: [], friends: [], events: [] };

  return { ...match.readSurroundings(), ...own, dummies: [], enemies: [] };
}

function playUntilWon(): void {
  server.onState(createState());
  server.onWon([]);
}

test("who comes back to the same match goes on with it, and is not told of the victory again", () => {
  welcome(0);
  playUntilWon();
  welcome(0);
  playUntilWon();

  expect(told).toEqual(["match", "won"]);
});

test("who was away while the friends started another match plays it, and hears of its victory", () => {
  welcome(0);
  playUntilWon();
  welcome(1);
  playUntilWon();

  expect(told).toEqual(["match", "won", "match", "won"]);
});

test("who saw the friends gather again keeps the next match when the connection comes back", () => {
  welcome(0);
  playUntilWon();
  server.onWaiting(WAITING, 1);
  server.onState(createState());
  welcome(1);
  playUntilWon();

  expect(told).toEqual(["match", "won", "waiting", "match", "won"]);
});
