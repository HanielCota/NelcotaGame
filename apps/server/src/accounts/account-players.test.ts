import { afterEach, beforeEach, expect, test } from "bun:test";

import { TestContacts } from "../contacts/test-contacts";
import { TestPage } from "../test-page";
import { session } from "./tables";
import {
  newAccount,
  PASSWORD,
  signUp,
  startTestServer,
  type TestServer,
  TestVisitor,
} from "./test-accounts";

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

test("who has an account plays with its name, and a change of it reaches the room", async () => {
  const ana = await signUp(server);
  await using page = new TestPage(server.url, { cookie: ana.cookie });

  await page.send(NEW_ROOM);

  expect((await page.next("waiting")).room.seats[0]?.nickname).toBe("Ana");

  await ana.ask("/update-user", { name: "Ana Clara" });
  await page.send({ kind: "rename" });

  expect((await page.next("waiting")).room.seats[0]?.nickname).toBe("Ana Clara");
});

test("who signed out or deleted the account no longer plays with the old cookie", async () => {
  const [ana, bia] = await Promise.all([signUp(server), signUp(server, "Bia")]);
  const cookies = [ana.cookie, bia.cookie, `${ana.cookie.slice(0, -4)}AAAA`];

  await ana.ask("/sign-out", {});
  await bia.ask("/delete-user", { password: PASSWORD });

  const pages = cookies.map((cookie) => new TestPage(server.url, { cookie }));

  expect(await Promise.all(pages.map(({ closed }) => closed))).toEqual([1006, 1006, 1006]);
});

test("the published sockets only accept the exact public origin", async () => {
  const origin = "https://game.example.com";
  const published = startTestServer({ isPageElsewhere: false, address: origin });

  try {
    const visitor = new TestVisitor(published, { origin });

    await visitor.ask("/sign-up/email", newAccount("Ana"));

    const { cookie } = visitor;
    await using room = new TestPage(published.url, { cookie, origin });
    await using stranger = new TestPage(published.url, { cookie, origin: `${origin}:8443` });
    await using contacts = new TestContacts(published.url, {
      cookie,
      origin: "http://127.0.0.1:4180",
    });

    await room.send(NEW_ROOM);
    expect((await room.next("welcome")).you).toBe("player-1");
    expect(await Promise.all([stranger.closed, contacts.closed])).toEqual([1006, 1006]);
  } finally {
    await published.stop();
  }
});

test("an idle contact connection ends when its session expires", async () => {
  const ana = await signUp(server);
  await using contacts = new TestContacts(server.url, ana);

  await contacts.see({});
  server.database
    .update(session)
    .set({ expiresAt: new Date(0) })
    .run();

  expect(await contacts.closed).toBe(1008);
});

test("revoking a device closes its match and contacts but keeps the current device", async () => {
  const ana = await signUp(server);
  const phone = new TestVisitor(server);

  await phone.ask("/sign-in/username", { username: "ana", password: PASSWORD });

  await using page = new TestPage(server.url, phone);
  await using contacts = new TestContacts(server.url, phone);
  await using current = new TestPage(server.url, ana);

  await page.send(NEW_ROOM);
  await page.next("welcome");
  await contacts.see({});
  await ana.ask("/revoke-other-sessions", {});
  await current.send(NEW_ROOM);
  await current.next("welcome");

  expect(await Promise.all([page.closed, contacts.closed])).toEqual([1008, 1008]);
});
