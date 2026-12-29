import { describe, expect, test } from "bun:test";

import { type Command, PLACES, STANDING, stepsIn, WANTS } from "@nelcota/game";
import {
  AWAY_SECONDS,
  type MatchState,
  MAX_PLAYERS,
  readServerMessage,
  type ServerMessage,
  STEPS_PER_STATE,
} from "@nelcota/protocol";

import { type Link, Room, type Seat } from "./room";

interface FakePage extends Link {
  readonly messages: ServerMessage[];
  isClosed: boolean;
}

/** Keeps what the server says, after the same trip that a message makes over the network. */
function openPage(): FakePage {
  const page: FakePage = {
    messages: [],
    isClosed: false,
    send(message) {
      const received = readServerMessage(JSON.stringify(message));

      if (received === null) {
        throw new Error(`The page would refuse: ${JSON.stringify(message)}`);
      }

      page.messages.push(received);
    },
    close() {
      page.isClosed = true;
    },
  };

  return page;
}

function enter(room: Room, page: Link, place: keyof typeof PLACES = "ranch"): Seat {
  const seat = room.enter(place, page);

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

function statesOf({ messages }: FakePage): MatchState[] {
  return messages.flatMap((message) => (message.kind === "state" ? [message.state] : []));
}

function lastStateOf(page: FakePage): MatchState {
  const state = statesOf(page).at(-1);

  if (state === undefined) {
    throw new Error("The page received no state.");
  }

  return state;
}

function advance(room: Room, steps: number, act: () => void = () => undefined): void {
  for (let step = 0; step < steps; step += 1) {
    act();
    room.advance();
  }
}

const EAST: Command = { ...STANDING, walk: { x: 1, z: 0 } };

describe("a room", () => {
  test("shows to each one where the others are", () => {
    const room = new Room("ABCDEFGH");
    const [anaPage, biaPage] = [openPage(), openPage()];
    const ana = enter(room, anaPage);

    enter(room, biaPage);
    advance(room, 60, () => {
      room.receive(ana, { kind: "play", commands: [EAST] });
    });

    const [friend] = lastStateOf(biaPage).friends;

    expect(friend).toMatchObject({ id: ana.id, isAway: false });
    expect(friend?.x).toBeGreaterThan(PLACES.ranch.x + 3);
    expect(friend?.x).toBeCloseTo(lastStateOf(anaPage).player.x, 2);
    expect(lastStateOf(anaPage).done).toBe(60);
  });

  test("tells the state 20 times per second, with every event exactly once", () => {
    const room = new Room("ABCDEFGH");
    const [anaPage, biaPage] = [openPage(), openPage()];
    const ana = enter(room, anaPage);

    enter(room, biaPage);
    room.receive(ana, { kind: "play", commands: [{ ...STANDING, wants: ["whirlwind"] }] });
    advance(room, 60);

    const starts = statesOf(biaPage)
      .flatMap(({ events }) => events)
      .filter(({ kind }) => kind === "started");

    expect(statesOf(biaPage)).toHaveLength(60 / STEPS_PER_STATE);
    expect(starts).toHaveLength(1);
  });

  test("accepts four people, and no more", () => {
    const room = new Room("ABCDEFGH");
    const seats = Array.from({ length: MAX_PLAYERS }, () => enter(room, openPage()));

    expect(new Set(seats.map(({ id }) => id)).size).toBe(MAX_PLAYERS);
    expect(room.enter("ranch", openPage())).toBeNull();
  });
});

describe("who loses the connection", () => {
  test("keeps the place, and only the ticket takes it back", () => {
    const room = new Room("ABCDEFGH");
    const biaPage = openPage();
    const ana = enter(room, openPage(), "lagoon");

    enter(room, biaPage);
    ana.link = null;
    advance(room, stepsIn(AWAY_SECONDS));

    expect(lastStateOf(biaPage).friends).toMatchObject([{ id: ana.id, isAway: true }]);
    expect(room.comeBack(crypto.randomUUID(), openPage())).toBeNull();

    const page = openPage();

    expect(room.comeBack(ana.ticket, page)?.id).toBe(ana.id);

    advance(room, STEPS_PER_STATE);

    expect(lastStateOf(page)).toMatchObject({ player: PLACES.lagoon, done: 0 });
  });

  test("closes the old connection by coming back in a new one", () => {
    const room = new Room("ABCDEFGH");
    const old = openPage();
    const ana = enter(room, old);

    room.comeBack(ana.ticket, openPage());

    expect(old.isClosed).toBe(true);
  });

  test("loses the place after a while, and an empty room ends", () => {
    const room = new Room("ABCDEFGH");
    const ana = enter(room, openPage());

    ana.link = null;
    advance(room, stepsIn(AWAY_SECONDS) + 1);

    expect(room.isEmpty).toBe(true);
    expect(room.comeBack(ana.ticket, openPage())).toBeNull();
  });
});

describe("what each one sees", () => {
  test("has only the enemies that are near", () => {
    const room = new Room("ABCDEFGH");
    const [ranchPage, quarryPage] = [openPage(), openPage()];

    enter(room, ranchPage);
    enter(room, quarryPage, "quarry");
    advance(room, STEPS_PER_STATE);

    const idsOf = (page: FakePage): string[] => lastStateOf(page).enemies.map(({ id }) => id);

    expect(idsOf(quarryPage)).toContain("mini-boss-0");
    expect(idsOf(ranchPage)).not.toContain("mini-boss-0");
  });

  test("is always accepted by the page, during a whole fight of four people", () => {
    const room = new Room("ABCDEFGH");
    const pages = Array.from({ length: MAX_PLAYERS }, openPage);
    const places = ["ranch", "bandstand", "quarry", "marsh"] as const;
    const seats = pages.map((page, index) => enter(room, page, places[index]));
    let step = 0;

    advance(room, stepsIn(40), () => {
      step += 1;

      const turn = step / 90;
      const command: Command = {
        walk: { x: Math.sin(turn), z: Math.cos(turn) },
        target: null,
        wants: WANTS.filter((_, index) => step % (40 + index * 7) === 0),
      };

      for (const seat of seats) {
        room.receive(seat, { kind: "play", commands: [command] });
      }
    });

    const events = pages.flatMap(statesOf).flatMap((state) => state.events);
    const kinds = new Set(events.map(({ kind }) => kind));

    for (const kind of ["started", "landed", "hit", "hurt", "defeated", "blast"] as const) {
      expect(kinds).toContain(kind);
    }
  });
});
