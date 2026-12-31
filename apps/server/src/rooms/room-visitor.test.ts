import { afterAll, expect, test } from "bun:test";

import { signUp, startTestServer } from "../accounts/test-accounts";
import { TestPage } from "../test-page";

const server = startTestServer();

afterAll(async () => {
  await server.stop();
});

test("nobody enters the match of who plays alone, even with its code", async () => {
  const [caio, bia] = [await signUp(server, "Caio"), await signUp(server, "Bia")];

  await using page = new TestPage(server.url, caio);
  await using friend = new TestPage(server.url, bia);

  const join = { kind: "join", ticket: null, place: "ranch", hero: "swordswoman" };

  await page.send({ ...join, room: null, isAlone: true });

  const { room, ticket } = await page.next("welcome");

  await friend.send({ ...join, room, ticket, isAlone: false });

  expect(await friend.next("refused")).toEqual({ kind: "refused", reason: "roomFull" });
});
