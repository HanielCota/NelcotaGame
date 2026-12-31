import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { STANDING } from "@nelcota/game";
import {
  MATCH_PATH,
  MAX_COMMANDS,
  MAX_PLAYERS,
  readServerMessage,
  type ServerMessage,
  STATE_FORMAT,
  type WaitingRoom,
} from "@nelcota/protocol";

import { NOW } from "./rooms/test-fighter";
import { type GameServer, startServer } from "./server";
import { TestLine, TestPage } from "./test-page";
import {
  NO_FRIENDSHIPS,
  NO_SHOP,
  NO_UPGRADES,
  NO_WALLETS,
  signedInAs,
  TEST_PLAYERS,
} from "./test-players";

let server: GameServer;

beforeEach(() => {
  server = startServer({
    hostname: "127.0.0.1",
    port: 0,
    friendships: NO_FRIENDSHIPS,
    players: TEST_PLAYERS,
    wallets: NO_WALLETS,
    upgrades: NO_UPGRADES,
    shop: NO_SHOP,
  });
});

afterEach(async () => {
  await server.stop();
});

function canTwoStart({ room: { seats, canStart } }: { room: WaitingRoom }): boolean {
  return canStart && seats[1] !== null;
}

/** What a browser says when its page is closed or opened again. */
const PAGE_CLOSED = 1001;

const NEW_ROOM = {
  kind: "join",
  room: null,
  ticket: null,
  place: "ranch",
  hero: "swordswoman",
  isAlone: false,
};

async function openRoom(page: TestPage): Promise<{ room: string; ticket: string; you: string }> {
  await page.send(NEW_ROOM);

  return await page.next("welcome");
}

test("two shutdown requests wait for the same final payout", async () => {
  const stopping = server.stop();

  expect(server.stop()).toBe(stopping);
  await stopping;
});

test("a binary state reaches a player with the ordinary JSON welcome", async () => {
  let bytes = 0;
  await using page = new TestLine<ServerMessage>(server.url, {
    path: `${MATCH_PATH}?state=${STATE_FORMAT}`,
    read: readServerMessage,
    readBinary(buffer) {
      bytes += buffer.byteLength;

      return readServerMessage(buffer);
    },
  });

  await page.send({ ...NEW_ROOM, isAlone: true });
  const welcome = await page.next("welcome");
  const { state } = await page.next("state");

  expect(bytes).toBeGreaterThan(0);
  expect(welcome.you).toBe("player-1");
  expect(state.player.hero).toBe("swordswoman");
  expect(state.friends).toEqual([]);
});

describe("the game server", () => {
  test("opens a room, and who has its code plays in it", async () => {
    await using ana = new TestPage(server.url);
    await using bia = new TestPage(server.url);
    const { room } = await openRoom(ana);

    await bia.send({ ...NEW_ROOM, room });

    const { you } = await bia.next("welcome");

    await bia.send({ kind: "ready", isReady: true });
    await ana.until("waiting", canTwoStart);
    await ana.send({ kind: "start" });
    await ana.next("state");

    const { state } = await bia.next("state");

    expect(you).toBe("player-2");
    expect(state.friends.map(({ id }) => id)).toEqual(["player-1"]);
  });

  test("calls each person by the name of their account", async () => {
    await using ana = new TestPage(server.url);
    await using bia = new TestPage(server.url, { cookie: signedInAs("Bia") });
    const { room } = await openRoom(ana);

    await bia.send({ ...NEW_ROOM, room });

    const { room: seen } = await bia.next("waiting");

    expect(seen.seats.map((seat) => seat?.nickname)).toEqual(["Ana", "Bia", undefined, undefined]);
  });

  test("tells who has a wrong code that the room does not exist", async () => {
    await using page = new TestPage(server.url);

    await page.send({ ...NEW_ROOM, room: "ABCDEFGH" });

    expect(await page.next("refused")).toEqual({ kind: "refused", reason: "noRoom" });
    expect(await page.closed).toBe(1000);
  });

  test("tells the fifth person that the room is full", async () => {
    await using first = new TestPage(server.url);
    const { room } = await openRoom(first);
    const others = Array.from({ length: MAX_PLAYERS }, () => new TestPage(server.url));

    await Promise.all(others.map((page) => page.send({ ...NEW_ROOM, room })));

    expect(await Promise.any(others.map((page) => page.next("refused")))).toEqual({
      kind: "refused",
      reason: "roomFull",
    });

    await Promise.all(others.map((page) => page[Symbol.asyncDispose]()));
  });

  test("gives the place back after the connection is cut, and not after a goodbye", async () => {
    await using friend = new TestPage(server.url);
    const { room } = await openRoom(friend);
    const lost = new TestPage(server.url);

    await lost.send({ ...NEW_ROOM, room });

    const { ticket, you } = await lost.next("welcome");

    lost.cut();
    await lost.closed;

    await using back = new TestPage(server.url);

    await back.send({ ...NEW_ROOM, room, ticket });

    expect(await back.next("welcome")).toMatchObject({ you, ticket });

    back.close();
    await back.closed;

    await using late = new TestPage(server.url);

    await late.send({ ...NEW_ROOM, room, ticket });

    expect((await late.next("welcome")).ticket).not.toBe(ticket);
  });
});

test("a replacement connection keeps the seat and stops the old one reconnecting", async () => {
  await using first = new TestPage(server.url);
  await using second = new TestPage(server.url);
  const { room, ticket, you } = await openRoom(first);

  await second.send({ ...NEW_ROOM, room, ticket });
  expect(await second.next("welcome")).toMatchObject({ room, ticket, you });
  expect(await first.closed).toBe(1008);
  await second.send({ kind: "start" });
  expect((await second.next("state")).state.friends).toEqual([]);
});

test("five rooms of one account still leave room for another account", async () => {
  await using pages = new AsyncDisposableStack();
  const open = Array.from({ length: 5 }, () => pages.use(new TestPage(server.url)));

  await Promise.all(open.map(openRoom));

  const extra = pages.use(new TestPage(server.url));
  const other = pages.use(new TestPage(server.url, { cookie: signedInAs("Bia") }));

  await extra.send(NEW_ROOM);
  expect(await extra.next("refused")).toMatchObject({ reason: "serverFull" });
  expect((await openRoom(other)).you).toBe("player-1");
});

test("a page that is opened again finds its room, even when nobody else was there", async () => {
  const page = new TestPage(server.url);
  const { room, you } = await openRoom(page);

  page.close(PAGE_CLOSED);
  await page.closed;
  await Bun.sleep(100); // some steps of the server, in which an empty room would end

  await using again = new TestPage(server.url);

  await again.send({ ...NEW_ROOM, room });

  const welcome = await again.next("welcome");

  expect(welcome.room).toBe(room);
  expect(welcome.you).not.toBe(you);
});

describe("the connection is closed for", () => {
  test.each([
    ["is not JSON", "hello"],
    ["has an unknown kind", { kind: "win" }],
    ["starts before joining", { kind: "start" }],
    ["is ready in a way that does not exist", { kind: "ready", isReady: "yes" }],
    ["plays before joining", { kind: "play", seen: NOW, commands: [STANDING] }],
    ["says their own name", { ...NEW_ROOM, nickname: "Bia" }],
    ["says where the player is", { ...NEW_ROOM, x: 10, z: 10 }],
    ["asks for a place that does not exist", { ...NEW_ROOM, place: "constructor" }],
  ])("who %s", async (_, message) => {
    await using page = new TestPage(server.url);

    await page.send(message);

    expect(await page.closed).toBe(1008);
  });

  test("who joins twice or sends too many steps", async () => {
    await using twice = new TestPage(server.url);
    await using greedy = new TestPage(server.url);

    await Promise.all([openRoom(twice), openRoom(greedy)]);
    await twice.send(NEW_ROOM);
    await greedy.send({
      kind: "play",
      seen: NOW,
      commands: Array.from({ length: MAX_COMMANDS + 1 }, () => STANDING),
    });

    expect(await Promise.all([twice.closed, greedy.closed])).toEqual([1008, 1008]);
  });

  test("who sends messages without a pause", async () => {
    await using page = new TestPage(server.url);

    await openRoom(page);
    await Promise.all(
      Array.from({ length: 400 }, () =>
        page.send({ kind: "play", seen: NOW, commands: [STANDING] }),
      ),
    );

    expect(await page.closed).toBe(1013);
  });

  test("who is signed out, or has the cookie of nobody", async () => {
    await using signedOut = new TestPage(server.url, { cookie: "" });
    await using unknown = new TestPage(server.url, { cookie: "better-auth.session_token=made.up" });
    const plain = await fetch(new URL(MATCH_PATH, server.url), {
      headers: { origin: "http://127.0.0.1:4180" },
      signal: AbortSignal.timeout(2000),
    });

    expect(await Promise.all([signedOut.closed, unknown.closed])).toEqual([1006, 1006]);
    expect(plain.status).toBe(401);
  });

  test("a page of another site, or without an origin", async () => {
    await using stranger = new TestPage(server.url, { origin: "https://example.com" });
    const plain = await fetch(new URL(MATCH_PATH, server.url), {
      signal: AbortSignal.timeout(2000),
    });

    expect(await stranger.closed).toBe(1006);
    expect(plain.status).toBe(403);
  });
});

describe("the health of the server", () => {
  test("counts the rooms, and forgets the ones that ended", async () => {
    const readRooms = async (): Promise<unknown> =>
      await (
        await fetch(new URL("/health", server.url), { signal: AbortSignal.timeout(2000) })
      ).json();
    const page = new TestPage(server.url);

    await openRoom(page);

    expect(await readRooms()).toEqual({ rooms: 1 });

    page.close();
    await page.closed;
    await Bun.sleep(100);

    expect(await readRooms()).toEqual({ rooms: 0 });
  });
});

test("a match answers a ping with its sequence without waiting for a command", async () => {
  await using page = new TestPage(server.url);

  await page.send({ ...NEW_ROOM, isAlone: true });
  await page.next("state");
  await page.send({ kind: "ping", sequence: 7 });

  expect(await page.next("pong")).toEqual({ kind: "pong", sequence: 7 });
});
