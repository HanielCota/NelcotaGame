import { describe, expect, test } from "bun:test";

import {
  type Command,
  createMatch,
  type Dummy,
  DUMMY_STRIKE,
  PLACES,
  STANDING,
  stepsIn,
  WANTS,
} from "@nelcota/game";
import {
  AWAY_SECONDS,
  type MatchState,
  MAX_PLAYERS,
  readServerMessage,
  type ServerMessage,
  STEPS_PER_STATE,
  type WaitingRoom,
} from "@nelcota/protocol";

import { Room } from "./room";
import type { Link, Seat } from "./seats/seat";
import { NOW } from "./test-fighter";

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
  const seat = room.enter({ place, hero: "swordswoman", nickname: "Ana", player: "ana" }, page);

  if (seat === null) {
    throw new Error("The room is full.");
  }

  return seat;
}

/** Everybody is ready and asks to start, which only counts for the host. */
function play(room: Room, ...seats: Seat[]): void {
  for (const seat of seats) {
    room.receive(seat, { kind: "ready", isReady: true });
  }

  for (const seat of seats) {
    room.receive(seat, { kind: "start" });
  }
}

function lastWaitingOf({ messages }: FakePage): WaitingRoom {
  const rooms = messages.flatMap((message) => (message.kind === "waiting" ? [message.room] : []));
  const room = rooms.at(-1);

  if (room === undefined) {
    throw new Error("The page received no waiting room.");
  }

  return room;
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

function findStriker(): Dummy {
  const { dummies } = createMatch().readSurroundings();
  const striker = dummies.find(({ kind }) => kind === "striker");

  if (striker === undefined) {
    throw new Error("No dummy of the ranch strikes.");
  }

  return striker;
}

/** Raises the guard just before the blow, which makes it a perfect one. */
function guardAgainst({ id }: Dummy, page: FakePage): Command {
  const strikeSteps =
    statesOf(page)
      .at(-1)
      ?.dummies.find((dummy) => dummy.id === id)?.strikeSteps ?? 0;
  const isBlowNear = strikeSteps >= stepsIn(DUMMY_STRIKE.landsAt - 0.1);

  return { ...STANDING, wants: isBlowNear ? ["parry"] : [] };
}

function strikesSeenBy(page: FakePage): string[] {
  return statesOf(page)
    .flatMap(({ events }) => events)
    .flatMap((event) => (event.kind === "landed" ? [event.strike] : []));
}

describe("the heroes of a room", () => {
  test("everybody sees who each one chose, and nobody changes it during the match", () => {
    const room = new Room("ABCDEFGH");
    const [anaPage, biaPage] = [openPage(), openPage()];
    const ana = enter(room, anaPage);
    const bia = enter(room, biaPage);

    room.receive(ana, { kind: "choose", hero: "iceArcher" });
    advance(room, 1);

    expect(lastWaitingOf(biaPage).seats).toMatchObject([
      { hero: "iceArcher" },
      { hero: "swordswoman" },
      null,
      null,
    ]);

    play(room, ana, bia);
    room.receive(ana, { kind: "choose", hero: "swordswoman" });
    room.receive(ana, { kind: "play", seen: NOW, commands: [{ ...STANDING, wants: ["swing"] }] });
    advance(room, stepsIn(0.3));

    const { friends } = lastStateOf(biaPage);
    const arrows = statesOf(biaPage).flatMap((state) => state.arrows);

    expect(lastStateOf(anaPage).player.hero).toBe("iceArcher");
    expect(friends[0]?.hero).toBe("iceArcher");
    expect(arrows[0]).toMatchObject({ owner: ana.id, kind: "iceArrow" });
  });

  test("the skills of the archer fit in what the page accepts", () => {
    const room = new Room("ABCDEFGH");
    const page = openPage();
    const ana = enter(room, page);

    room.receive(ana, { kind: "choose", hero: "iceArcher" });
    play(room, ana);

    for (const want of WANTS) {
      room.receive(ana, { kind: "play", seen: NOW, commands: [{ ...STANDING, wants: [want] }] });
      advance(room, 60);
    }

    expect(statesOf(page).some(({ arrowRains }) => arrowRains.length > 0)).toBe(true);

    for (const strike of ["iceArrow", "iceRain", "volleyArrow", "frostNova"]) {
      expect(strikesSeenBy(page)).toContain(strike);
    }
  });
});

describe("a room", () => {
  test("shows to each one where the others are", () => {
    const room = new Room("ABCDEFGH");
    const [anaPage, biaPage] = [openPage(), openPage()];
    const ana = enter(room, anaPage);

    play(room, ana, enter(room, biaPage));
    advance(room, 60, () => {
      room.receive(ana, { kind: "play", seen: NOW, commands: [EAST] });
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

    play(room, ana, enter(room, biaPage));
    room.receive(ana, {
      kind: "play",
      seen: NOW,
      commands: [{ ...STANDING, wants: ["whirlwind"] }],
    });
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
    expect(
      room.enter({ place: "ranch", hero: "iceArcher", nickname: "Ana", player: "ana" }, openPage()),
    ).toBeNull();
  });
});

describe("while people gather", () => {
  test("everybody sees who is there, who is ready and who starts", () => {
    const room = new Room("ABCDEFGH");
    const [anaPage, biaPage] = [openPage(), openPage()];

    enter(room, anaPage);

    const bia = enter(room, biaPage);

    bia.nickname = "Bia";
    room.receive(bia, { kind: "ready", isReady: true });
    advance(room, 1);

    const seen = {
      seats: [
        {
          id: "player-1",
          nickname: "Ana",
          hero: "swordswoman" as const,
          outfit: null,
          isHost: true,
          isReady: false,
          isAway: false,
        },
        {
          id: "player-2",
          nickname: "Bia",
          hero: "swordswoman" as const,
          outfit: null,
          isHost: false,
          isReady: true,
          isAway: false,
        },
        null,
        null,
      ],
      canStart: true,
    };

    expect(lastWaitingOf(anaPage)).toEqual(seen);
    expect(lastWaitingOf(biaPage)).toEqual(seen);
    expect(statesOf(anaPage)).toBeEmpty();
  });

  test("tells only what changed, and gives a sign of life once per second", () => {
    const room = new Room("ABCDEFGH");
    const page = openPage();

    enter(room, page);
    advance(room, stepsIn(3));

    expect(page.messages.map(({ kind }) => kind)).toEqual([
      "welcome",
      "talk",
      ...Array.from({ length: 4 }, () => "waiting" as const),
    ]);
  });
});

describe("the start of the match", () => {
  test("only the host starts, and only when everybody is ready", () => {
    const room = new Room("ABCDEFGH");
    const page = openPage();
    const [ana, bia] = [enter(room, page), enter(room, openPage())];

    room.receive(ana, { kind: "start" });
    room.receive(bia, { kind: "ready", isReady: true });
    room.receive(bia, { kind: "start" });
    room.receive(bia, { kind: "ready", isReady: false });
    room.receive(ana, { kind: "start" });
    advance(room, STEPS_PER_STATE);

    expect(statesOf(page)).toBeEmpty();
    expect(lastWaitingOf(page).canStart).toBe(false);

    play(room, ana, bia);
    advance(room, STEPS_PER_STATE);

    expect(lastStateOf(page).friends).toHaveLength(1);
  });

  test("the next one starts when the host loses the connection, and nobody waits for the lost one", () => {
    const room = new Room("ABCDEFGH");
    const page = openPage();
    const [ana, bia] = [enter(room, openPage()), enter(room, page)];

    ana.link = null;
    advance(room, 1);

    expect(lastWaitingOf(page)).toMatchObject({
      seats: [{ isHost: false, isAway: true }, { isHost: true }, null, null],
      canStart: true,
    });

    room.receive(bia, { kind: "start" });
    advance(room, STEPS_PER_STATE);

    expect(lastStateOf(page).friends).toMatchObject([{ id: ana.id, isAway: true }]);
  });

  test("a friend who comes after the start enters the match at once", () => {
    const room = new Room("ABCDEFGH");
    const late = openPage();

    play(room, enter(room, openPage()));
    enter(room, late);
    advance(room, STEPS_PER_STATE);

    expect(lastStateOf(late).friends).toHaveLength(1);
  });

  test("a move that arrives before the match does not count in it", () => {
    const room = new Room("ABCDEFGH");
    const page = openPage();
    const ana = enter(room, page);

    room.receive(ana, { kind: "play", seen: NOW, commands: [EAST] });
    play(room, ana);
    advance(room, STEPS_PER_STATE);

    expect(lastStateOf(page)).toMatchObject({ done: 0, player: PLACES.ranch });
  });
});

describe("who loses the connection", () => {
  test("keeps the place, and only the ticket takes it back", () => {
    const room = new Room("ABCDEFGH");
    const biaPage = openPage();
    const ana = enter(room, openPage(), "lagoon");

    play(room, ana, enter(room, biaPage));
    ana.link = null;
    advance(room, stepsIn(AWAY_SECONDS));

    expect(lastStateOf(biaPage).friends).toMatchObject([{ id: ana.id, isAway: true }]);
    expect(room.comeBack({ ticket: crypto.randomUUID(), player: "ana" }, openPage())).toBeNull();

    const page = openPage();

    expect(room.comeBack(ana, page)?.id).toBe(ana.id);

    advance(room, STEPS_PER_STATE);

    expect(lastStateOf(page)).toMatchObject({ player: PLACES.lagoon, done: 0 });
  });

  test("does not lose the place to another account that has the ticket", () => {
    const room = new Room("ABCDEFGH");
    const { ticket } = enter(room, openPage());

    expect(room.comeBack({ ticket, player: "somebody-else" }, openPage())).toBeNull();
  });

  test("closes the old connection by coming back in a new one", () => {
    const room = new Room("ABCDEFGH");
    const old = openPage();
    const ana = enter(room, old);

    room.comeBack(ana, openPage());

    expect(old.isClosed).toBe(true);
  });

  test("loses the place after a while, and an empty room ends", () => {
    const room = new Room("ABCDEFGH");
    const ana = enter(room, openPage());

    ana.link = null;
    advance(room, stepsIn(AWAY_SECONDS) + 1);

    expect(room.isOver).toBe(true);
    expect(room.comeBack(ana, openPage())).toBeNull();
  });
});

describe("who closes the page", () => {
  test("leaves at once, and the room waits a while for them to open it again", () => {
    const room = new Room("ABCDEFGH");

    room.closePage(enter(room, openPage()));
    advance(room, stepsIn(AWAY_SECONDS) - 1);

    expect(room.isOver).toBe(false);

    advance(room, 1);

    expect(room.isOver).toBe(true);
  });

  test("does not keep the room open for the others who say goodbye", () => {
    const room = new Room("ABCDEFGH");
    const bia = enter(room, openPage());

    room.closePage(enter(room, openPage()));
    advance(room, 1);
    room.leave(bia);

    expect(room.isOver).toBe(true);
  });
});

describe("what each one sees", () => {
  test("has only the enemies that are near", () => {
    const room = new Room("ABCDEFGH");
    const [ranchPage, quarryPage] = [openPage(), openPage()];

    play(room, enter(room, ranchPage), enter(room, quarryPage, "quarry"));
    advance(room, STEPS_PER_STATE);

    const idsOf = (page: FakePage): string[] => lastStateOf(page).enemies.map(({ id }) => id);
    const guard = createMatch()
      .readSurroundings()
      .enemies.find(({ kind }) => kind === "stoneCashew");

    expect(idsOf(quarryPage)).toContain(String(guard?.id));
    expect(idsOf(ranchPage)).not.toContain(String(guard?.id));
  });

  test("is accepted by everybody when somebody answers a perfect guard", () => {
    const room = new Room("ABCDEFGH");
    const [anaPage, biaPage] = [openPage(), openPage()];
    const ana = enter(room, anaPage);
    const striker = findStriker();
    const dash: Command = { ...STANDING, target: { x: striker.x, z: striker.z }, wants: ["dash"] };

    play(room, ana, enter(room, biaPage));
    room.receive(ana, { kind: "play", seen: NOW, commands: [dash] });
    advance(room, stepsIn(6), () => {
      room.receive(ana, { kind: "play", seen: NOW, commands: [guardAgainst(striker, anaPage)] });
    });

    expect(strikesSeenBy(anaPage)).toContain("finish");
    expect(strikesSeenBy(biaPage)).toContain("finish");
  });

  test("is always accepted by the page, during a whole fight of four people", () => {
    const room = new Room("ABCDEFGH");
    const pages = Array.from({ length: MAX_PLAYERS }, openPage);
    const places = ["ranch", "bandstand", "quarry", "marsh"] as const;
    const seats = pages.map((page, index) => enter(room, page, places[index]));
    let step = 0;

    play(room, ...seats);

    advance(room, stepsIn(60), () => {
      step += 1;

      const turn = step / 90;
      const command: Command = {
        walk: { x: Math.sin(turn), z: Math.cos(turn) },
        isSprinting: step % 200 < 100,
        isHolding: step % 300 < 150,
        target: null,
        lockedOn: null,
        wants: WANTS.filter((_, index) => step % (40 + index * 7) === 0),
      };

      for (const seat of seats) {
        room.receive(seat, { kind: "play", seen: NOW, commands: [command] });
      }
    });

    const events = pages.flatMap(statesOf).flatMap((state) => state.events);
    const kinds = new Set(events.map(({ kind }) => kind));

    for (const kind of ["started", "landed", "hit", "hurt", "defeated", "blast"] as const) {
      expect(kinds).toContain(kind);
    }
  });
});
