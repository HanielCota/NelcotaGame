import { afterEach, beforeEach, expect, test } from "bun:test";

import { TestPage } from "../test-page";
import { PASSWORD, signUp, startTestServer, type TestServer } from "./test-accounts";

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
