import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { MAX_CONTACTS, MAX_PLAYERS, type WaitingRoom } from "@nelcota/protocol";

import * as accounts from "../accounts/tables";
import { PASSWORD, signUp, startTestServer, type TestServer } from "../accounts/test-accounts";
import { TestPage } from "../test-page";
import { friendship } from "./tables";
import { befriend, idOf, TestContacts } from "./test-contacts";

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

function canTwoStart({ room: { seats, canStart } }: { room: WaitingRoom }): boolean {
  return canStart && seats[1] !== null;
}

/** Lines of the database for as many people as a list holds. */
function fillList(username: string): void {
  const people = server.database.select().from(accounts.user).all();
  const who = people.find((person) => person.username === username)?.id ?? "";
  const moment = new Date("2026-01-01T00:00:00Z");
  const ids = Array.from({ length: MAX_CONTACTS }, (_, index) => `0-${index}`);

  server.database
    .insert(accounts.user)
    .values(
      ids.map((id) => ({
        id,
        name: id,
        username: id,
        email: `${id}@example.com`,
        createdAt: moment,
        updatedAt: moment,
      })),
    )
    .run();
  server.database
    .insert(friendship)
    .values(ids.map((id) => ({ firstId: id, secondId: who, askerId: id })))
    .run();
}

describe("a friendship", () => {
  test("begins only when the other person accepts, and both see each other then", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
    await using anaPage = new TestContacts(server.url, ana);
    await using biaPage = new TestContacts(server.url, bia);

    expect(await anaPage.ask({ kind: "add", username: "BIA" })).toBeNull();
    expect(await anaPage.ask({ kind: "add", username: "bia" })).toBe("alreadyAsked");

    const who = idOf(await biaPage.see({ Ana: "asking" }), "Ana");

    expect(await biaPage.ask({ kind: "accept", who })).toBeNull();

    const [contact] = await biaPage.see({ Ana: "online" });

    expect(contact).toEqual({ id: who, name: "Ana", username: "ana", state: "online" });
    expect(await biaPage.ask({ kind: "add", username: "ana" })).toBe("alreadyFriends");
  });

  test("is not accepted by who asked for it", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
    await using anaPage = new TestContacts(server.url, ana);

    await anaPage.send({ kind: "add", username: "bia" });

    const who = idOf(await anaPage.see({ Bia: "asked" }), "Bia");

    await anaPage.next("answered");

    expect(await anaPage.ask({ kind: "accept", who })).toBe("gone");

    await using biaPage = new TestContacts(server.url, bia);

    await biaPage.see({ Ana: "asking" });
  });

  test("begins at once when both asked", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
    await using anaPage = new TestContacts(server.url, ana);
    await using biaPage = new TestContacts(server.url, bia);

    expect(await anaPage.ask({ kind: "add", username: "bia" })).toBeNull();
    expect(await biaPage.ask({ kind: "add", username: "ana" })).toBeNull();

    await Promise.all([anaPage.see({ Bia: "online" }), biaPage.see({ Ana: "online" })]);
  });

  test("ends for both when one of them removes the other", async () => {
    const people = await Promise.all([signUp(server), signUp(server, "Bia")]);
    const { ana, bia, anaId, biaId } = await befriend(server, ...people);

    expect(await bia.ask({ kind: "remove", who: anaId })).toBeNull();
    await ana.see({});
    expect(await ana.ask({ kind: "invite", who: biaId })).toBe("gone");

    await Promise.all([ana[Symbol.asyncDispose](), bia[Symbol.asyncDispose]()]);
  });

  test("ends when the account of one of them is deleted", async () => {
    const people = await Promise.all([signUp(server), signUp(server, "Bia")]);
    const { ana, bia, biaId } = await befriend(server, ...people);

    await people[1].ask("/delete-user", { password: PASSWORD });
    bia.close();
    await ana.see({});

    expect(await ana.ask({ kind: "invite", who: biaId })).toBe("gone");
    expect(server.database.select().from(friendship).all()).toEqual([]);

    await ana[Symbol.asyncDispose]();
  });
});

describe("nobody is added", () => {
  test("with a username that has no account, or with the own one", async () => {
    await using page = new TestContacts(server.url, await signUp(server));

    expect(await page.ask({ kind: "add", username: "nobody" })).toBe("noAccount");
    expect(await page.ask({ kind: "add", username: "ana" })).toBe("yourself");
  });

  test("to a full list, on any of the two sides", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);

    fillList("bia");

    await using anaPage = new TestContacts(server.url, ana);
    await using biaPage = new TestContacts(server.url, bia);

    expect(await anaPage.ask({ kind: "add", username: "bia" })).toBe("theirListFull");
    expect(await biaPage.ask({ kind: "add", username: "ana" })).toBe("listFull");
  });

  test("by who tries too many usernames, even in a new connection", async () => {
    const ana = await signUp(server);
    await using page = new TestContacts(server.url, ana);
    const tries = Array.from({ length: 40 }, (_, index) => `somebody${index}`);

    await Promise.all(tries.map((username) => page.ask({ kind: "add", username })));

    await using again = new TestContacts(server.url, ana);

    expect(await again.ask({ kind: "add", username: "one.more" })).toBe("tooMany");
  });
});

describe("a friend is called", () => {
  test("to the room of who calls, and sees where each one is", async () => {
    const people = await Promise.all([signUp(server), signUp(server, "Bia")]);
    const { ana, bia, anaId, biaId } = await befriend(server, ...people);

    expect(await ana.ask({ kind: "invite", who: biaId })).toBe("noRoom");

    await using anaRoom = new TestPage(server.url, people[0]);

    await anaRoom.send(NEW_ROOM);

    const { room } = await anaRoom.next("welcome");

    expect(await ana.ask({ kind: "invite", who: biaId })).toBeNull();
    await bia.see({ Ana: "gathering" });
    expect(await bia.next("invited")).toEqual({ kind: "invited", from: anaId, room });

    await using biaRoom = new TestPage(server.url, people[1]);

    await biaRoom.send({ ...NEW_ROOM, room });
    await biaRoom.next("welcome");

    expect(await ana.ask({ kind: "invite", who: biaId })).toBe("alreadyHere");

    await biaRoom.send({ kind: "ready", isReady: true });
    await anaRoom.until("waiting", canTwoStart);
    await anaRoom.send({ kind: "start" });
    await bia.see({ Ana: "playing" });

    await Promise.all([ana[Symbol.asyncDispose](), bia[Symbol.asyncDispose]()]);
  });

  test("not when the friend is offline or the room is full", async () => {
    const people = await Promise.all([signUp(server), signUp(server, "Bia")]);
    const { ana, bia, biaId } = await befriend(server, ...people);
    const pages = Array.from({ length: MAX_PLAYERS }, () => new TestPage(server.url, people[0]));
    const [first, ...others] = pages;

    await first?.send(NEW_ROOM);

    const room = (await first?.next("welcome"))?.room;

    await Promise.all(others.map((page) => page.send({ ...NEW_ROOM, room })));
    await Promise.all(others.map((page) => page.next("welcome")));

    expect(await ana.ask({ kind: "invite", who: biaId })).toBe("roomFull");

    bia.close();
    await ana.see({ Bia: "offline" });

    expect(await ana.ask({ kind: "invite", who: biaId })).toBe("offline");

    await Promise.all([ana, bia, ...pages].map((page) => page[Symbol.asyncDispose]()));
  });

  test("not by somebody who only asked for the friendship, who also does not see them online", async () => {
    const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
    await using anaPage = new TestContacts(server.url, ana);
    await using biaPage = new TestContacts(server.url, bia);
    await using anaRoom = new TestPage(server.url, ana);

    await anaRoom.send(NEW_ROOM);
    await anaRoom.next("welcome");
    await biaPage.see({});
    await anaPage.send({ kind: "add", username: "bia" });

    const who = idOf(await anaPage.see({ Bia: "asked" }), "Bia");

    await anaPage.next("answered");

    expect(await anaPage.ask({ kind: "invite", who })).toBe("gone");
  });
});

test("the friends see a name as soon as it changes", async () => {
  const people = await Promise.all([signUp(server), signUp(server, "Bia")]);
  const { ana, bia } = await befriend(server, ...people);

  await people[0].ask("/update-user", { name: "Ana Clara" });

  expect(await ana.ask({ kind: "rename" })).toBeNull();

  await bia.see({ "Ana Clara": "online" });

  await Promise.all([ana[Symbol.asyncDispose](), bia[Symbol.asyncDispose]()]);
});

test("a new name reaches the list of a friend who opens the game again, without any message", async () => {
  const people = await Promise.all([signUp(server), signUp(server, "Bia")]);
  const { ana, bia } = await befriend(server, ...people);

  await people[0].ask("/update-user", { name: "Ana Clara" });

  await using again = new TestContacts(server.url, people[1]);

  expect(await again.see({ "Ana Clara": "online" })).toHaveLength(1);

  await Promise.all([ana[Symbol.asyncDispose](), bia[Symbol.asyncDispose]()]);
});

describe("the connection is closed for", () => {
  test("who is signed out, comes from another site or writes something else", async () => {
    const { cookie } = await signUp(server);
    const pages = [
      new TestContacts(server.url, { cookie: "" }),
      new TestContacts(server.url, { cookie, origin: "https://example.com" }),
      new TestContacts(server.url, { cookie }),
    ];

    await pages[2]?.send({ kind: "accept", who: "somebody", me: "another" });

    expect(await Promise.all(pages.map(({ closed }) => closed))).toEqual([1006, 1006, 1008]);
  });

  test("the sixth page of the same person", async () => {
    const { cookie } = await signUp(server);
    const pages = Array.from({ length: 6 }, () => new TestContacts(server.url, { cookie }));

    expect(await Promise.race(pages.map(({ closed }) => closed))).toBe(1013);

    await Promise.all(pages.map((page) => page[Symbol.asyncDispose]()));
  });
});
