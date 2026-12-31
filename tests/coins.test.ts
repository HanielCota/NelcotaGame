import { afterAll, expect, test } from "bun:test";

import {
  signUp,
  startTestServer,
  type TestVisitor,
} from "../apps/server/src/accounts/test-accounts";
import { fillPurse } from "../apps/server/src/rooms/test-fighter";
import { TestPage } from "../apps/server/src/test-page";
import { PROFILE_PATH, readProfile } from "../packages/protocol/src/protocol";
import { watchFights } from "./test-fight";

const TEST_MS = 30_000;
const SPEED = 6;

const JOIN_ALONE = {
  kind: "join",
  room: null,
  ticket: null,
  place: "crossroads",
  hero: "swordswoman",
  isAlone: true,
} as const;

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
  "the coins of a phase are in the account only after its last boss falls",
  async () => {
    using fights = watchFights();

    const ana = await signUp(server, "Ana");

    await using page = new TestPage(server.url, ana);

    await page.send(JOIN_ALONE);

    expect((await page.next("coins")).coins).toBe(0);

    const won = await fillPurse(page);

    expect(won).toBeGreaterThan(0);
    expect(await readCoins(ana)).toBe(0);

    fights.endPhase();

    expect((await page.next("coins")).coins).toBeGreaterThanOrEqual(won);

    page.close();
    await page.closed;

    expect(await readCoins(ana)).toBeGreaterThanOrEqual(won);
  },
  TEST_MS,
);

test(
  "who leaves in the middle of a phase leaves its coins behind",
  async () => {
    const bia = await signUp(server, "Bia");

    await using page = new TestPage(server.url, bia);

    await page.send(JOIN_ALONE);
    await fillPurse(page);
    page.close();
    await page.closed;

    expect(await readCoins(bia)).toBe(0);
  },
  TEST_MS,
);
