import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import {
  signUp,
  startTestServer,
  type TestServer,
  type TestVisitor,
} from "../accounts/test-accounts";
import { TestPage } from "../test-page";
import { befriend, TestContacts } from "./test-contacts";

const PAGE_CLOSED = 1001; // what a browser says when it opens the page again

const NEW_ROOM = {
  kind: "join",
  room: null,
  ticket: null,
  place: "ranch",
  hero: "swordswoman",
  isAlone: false,
};

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

interface Called extends Awaited<ReturnType<typeof befriend>> {
  people: [TestVisitor, TestVisitor];
  anaRoom: TestPage;
  room: string;
}

/** Ana is in a room, and called Bia to it. */
async function call(): Promise<Called> {
  const people: Called["people"] = await Promise.all([signUp(server), signUp(server, "Bia")]);
  const friends = await befriend(server, ...people);
  const anaRoom = new TestPage(server.url, people[0]);

  await anaRoom.send(NEW_ROOM);

  const { room } = await anaRoom.next("welcome");

  expect(await friends.ana.ask({ kind: "invite", who: friends.biaId })).toBeNull();
  expect(await friends.bia.hear(1)).toEqual([{ from: friends.anaId, room }]);

  return { ...friends, people, anaRoom, room };
}

async function leaveAll({ ana, bia, anaRoom }: Called): Promise<void> {
  await Promise.all([ana, bia, anaRoom].map((page) => page[Symbol.asyncDispose]()));
}

describe("a call is still there", () => {
  test("when who was called opens the page again", async () => {
    const called = await call();

    called.bia.close(PAGE_CLOSED);
    await called.bia.closed;

    await using again = new TestContacts(server.url, called.people[1]);

    expect(await again.hear(1)).toEqual([{ from: called.anaId, room: called.room }]);
    await leaveAll(called);
  });

  test("when who called opens the page again", async () => {
    const called = await call();
    const { ana, bia, anaRoom, people, anaId, room } = called;

    ana.close(PAGE_CLOSED);
    anaRoom.close(PAGE_CLOSED);
    await bia.see({ Ana: "offline" });

    await using anaAgain = new TestContacts(server.url, people[0]);

    await bia.see({ Ana: "online" }); // the list comes back before the room

    await using roomAgain = new TestPage(server.url, people[0]);

    await roomAgain.send({ ...NEW_ROOM, room });
    await bia.see({ Ana: "gathering" });

    await using biaAgain = new TestContacts(server.url, people[1]);

    expect(await biaAgain.next("calls")).toEqual({ kind: "calls", calls: [{ from: anaId, room }] });
    await anaAgain[Symbol.asyncDispose]();
    await leaveAll(called);
  });
});

describe("a call ends", () => {
  test("in every page of who was called when they dismiss it", async () => {
    const called = await call();
    const { bia, people, anaId, room } = called;

    await using other = new TestContacts(server.url, people[1]);

    expect(await other.hear(1)).toEqual([{ from: anaId, room }]);

    expect(await bia.ask({ kind: "dismiss", who: anaId })).toBeNull();

    expect(await Promise.all([bia.hear(0), other.hear(0)])).toEqual([[], []]);

    await using again = new TestContacts(server.url, people[1]);

    expect(await again.next("calls")).toEqual({ kind: "calls", calls: [] });
    await leaveAll(called);
  });

  test("when who was called enters the room", async () => {
    const called = await call();

    await using biaRoom = new TestPage(server.url, called.people[1]);

    await biaRoom.send({ ...NEW_ROOM, room: called.room });
    expect(await called.bia.hear(0)).toEqual([]);
    await leaveAll(called);
  });

  test("when who called leaves the room, even if somebody else stays in it", async () => {
    const called = await call();

    await using caioRoom = new TestPage(server.url, await signUp(server, "Caio"));

    await caioRoom.send({ ...NEW_ROOM, room: called.room });
    await caioRoom.next("welcome");
    called.anaRoom.close();
    expect(await called.bia.hear(0)).toEqual([]);
    await leaveAll(called);
  });

  test("when the friendship does", async () => {
    const called = await call();

    await called.ana.ask({ kind: "remove", who: called.biaId });
    expect(await called.bia.hear(0)).toEqual([]);
    await leaveAll(called);
  });

  test("never by somebody else", async () => {
    const called = await call();

    await called.ana.ask({ kind: "dismiss", who: called.biaId });

    await using again = new TestContacts(server.url, called.people[1]);

    expect(await again.hear(1)).toEqual([{ from: called.anaId, room: called.room }]);
    await leaveAll(called);
  });
});
