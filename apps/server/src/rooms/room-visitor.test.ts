import { afterAll, expect, test } from "bun:test";

import { PROFILE_PATH, readProfile } from "@nelcota/protocol";

import { signUp, startTestServer, type TestVisitor } from "../accounts/test-accounts";
import { TestPage } from "../test-page";
import { winCoins } from "./test-fighter";

const TEST_MS = 30_000;
const SPEED = 6;

const server = startTestServer({ readClock: () => performance.now() * SPEED });

afterAll(async () => {
  await server.stop();
});

async function readCoins({ cookie }: TestVisitor): Promise<number | undefined> {
  const answer = await fetch(new URL(PROFILE_PATH, server.url), {
    headers: { cookie },
    signal: AbortSignal.timeout(2000),
  });

  return readProfile(await answer.text())?.coins;
}

test(
  "who plays alone wins coins, which are in the account after they leave",
  async () => {
    const ana = await signUp(server, "Ana");

    await using page = new TestPage(server.url, ana);

    await page.send({
      kind: "join",
      room: null,
      ticket: null,
      place: "crossroads",
      hero: "swordswoman",
      isAlone: true,
    });

    expect((await page.next("coins")).coins).toBe(0);

    const won = await winCoins(page);

    page.close();
    await page.closed;

    expect(won).toBeGreaterThan(0);
    expect(await readCoins(ana)).toBeGreaterThanOrEqual(won);

    await using again = new TestPage(server.url, ana);

    await again.send({
      kind: "join",
      room: null,
      ticket: null,
      place: "ranch",
      hero: "iceArcher",
      isAlone: false,
    });

    expect((await again.next("coins")).coins).toBeGreaterThanOrEqual(won);
  },
  TEST_MS,
);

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
