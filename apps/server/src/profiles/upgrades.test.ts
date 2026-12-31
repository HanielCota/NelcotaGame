import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { NO_LEVELS } from "@nelcota/game";
import { readProfile, UPGRADES_PATH } from "@nelcota/protocol";

import {
  PASSWORD,
  signUp,
  startTestServer,
  type TestServer,
  type TestVisitor,
} from "../accounts/test-accounts";
import { TestPage } from "../test-page";
import { preference, upgrade, wallet } from "./tables";
import { createUpgrades } from "./upgrades";
import { createWallets } from "./wallets";

const DASH = { hero: "iceArcher", move: "dash", level: 1 } as const;

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

function idOf(name: string): string {
  const account = server.database.$client
    .query<{ id: string }, [string]>("select id from user where name = ?")
    .get(name);

  if (account === null) {
    throw new Error("Missing account");
  }

  return account.id;
}

/** Somebody with an account and with these coins. */
async function signUpWith(coins: number, name = "Ana"): Promise<TestVisitor> {
  const visitor = await signUp(server, name);

  createWallets(server.database).pay(new Map([[idOf(name), coins]]));

  return visitor;
}

async function order(
  cookie: string,
  wanted: unknown,
  {
    origin = server.url.origin,
    method = "POST",
  }: { origin?: string; method?: "POST" | "PUT" } = {},
): Promise<Response> {
  return await fetch(new URL(UPGRADES_PATH, server.url), {
    method,
    headers: { cookie, origin },
    body: JSON.stringify(wanted),
    signal: AbortSignal.timeout(5000),
  });
}

async function buy({ cookie }: TestVisitor, wanted: unknown): Promise<unknown> {
  const answer = await order(cookie, wanted);
  const text = await answer.text();
  const profile = readProfile(text);

  return profile === null
    ? { status: answer.status, code: /"code":"(\w+)"/.exec(text)?.[1] }
    : { status: answer.status, coins: profile.coins, levels: profile.levels.iceArcher };
}

test("obsolete moves cannot crowd a paid move out of the profile or the match", async () => {
  const ana = await signUpWith(200);
  const database = server.database.$client;

  for (let index = 0; index < 16; index += 1) {
    database.run(
      "insert into upgrade (user_id, hero, move, level) select id, 'iceArcher', ?, 1 from user where name = 'Ana'",
      [`archived-${index}`],
    );
  }

  const levels = { ...NO_LEVELS, dash: 1 };

  expect(await buy(ana, DASH)).toMatchObject({ levels });
  expect(createUpgrades(server.database).readHero(idOf("Ana"), "iceArcher")).toEqual(levels);
});

describe("an upgrade", () => {
  test("costs its price, one level after the other, and only for that hero", async () => {
    const ana = await signUpWith(200);

    expect(await buy(ana, DASH)).toEqual({
      status: 200,
      coins: 140,
      levels: { ...NO_LEVELS, dash: 1 },
    });
    expect(await buy(ana, { ...DASH, level: 2 })).toEqual({
      status: 200,
      coins: 20,
      levels: { ...NO_LEVELS, dash: 2 },
    });

    const profile = readProfile(await (await order(ana.cookie, DASH)).text());

    expect(profile?.levels.swordswoman).toEqual(NO_LEVELS);
  });

  test("that is ordered many times at once is paid once", async () => {
    const ana = await signUpWith(200);
    const answers = await Promise.all(Array.from({ length: 5 }, () => buy(ana, DASH)));
    const once = { status: 200, coins: 140, levels: { ...NO_LEVELS, dash: 1 } };

    expect(answers).toEqual([once, once, once, once, once]);
  });

  test("two different ones at once never spend the same coins twice", async () => {
    const ana = await signUpWith(100);
    const answers = await Promise.all([
      order(ana.cookie, DASH),
      order(ana.cookie, { ...DASH, move: "swing" }),
    ]);

    expect(answers.map(({ status }) => status).toSorted((one, other) => one - other)).toEqual([
      200, 409,
    ]);
    expect(server.database.select().from(upgrade).all()).toHaveLength(1);
    expect(server.database.select().from(wallet).get()?.coins).toBe(40);
  });

  test("is not sold without the coins, and leaves them there", async () => {
    const ana = await signUpWith(59);

    expect(await buy(ana, DASH)).toMatchObject({
      status: 409,
      code: "TOO_EXPENSIVE",
    });

    const bia = await signUp(server, "Bia"); // never had any

    expect(await buy(bia, DASH)).toMatchObject({
      status: 409,
      code: "TOO_EXPENSIVE",
    });
    expect(server.database.select().from(upgrade).all()).toEqual([]);
  });

  test("does not jump over a level", async () => {
    const ana = await signUpWith(9000);

    expect(await buy(ana, { ...DASH, level: 3 })).toMatchObject({
      status: 409,
      code: "TOO_FAR",
    });
  });
});

describe("an upgrade that was paid", () => {
  test("is only of its own person, and leaves with the account", async () => {
    const [ana, bia] = [await signUpWith(100), await signUpWith(100, "Bia")];

    await buy(ana, DASH);
    expect(await buy(bia, { ...DASH, level: 2 })).toMatchObject({ status: 409 });

    await ana.ask("/delete-user", { password: PASSWORD });
    expect(server.database.select().from(upgrade).all()).toEqual([]);
  });

  test("goes to the match with its person", async () => {
    const ana = await signUpWith(100);

    await buy(ana, DASH);

    await using page = new TestPage(server.url, { cookie: ana.cookie });

    await page.send({
      kind: "join",
      room: null,
      ticket: null,
      place: "ranch",
      hero: "iceArcher",
      isAlone: true,
    });

    expect((await page.next("state")).state.player.levels).toEqual({ ...NO_LEVELS, dash: 1 });
  });
});

describe("the server refuses an upgrade", () => {
  test("of who is signed out, from another site and in another way", async () => {
    const ana = await signUpWith(100);
    const answers = await Promise.all([
      order("", DASH),
      order(ana.cookie, DASH, { origin: "https://example.com" }),
      order(ana.cookie, DASH, { method: "PUT" }),
    ]);

    expect(answers.map(({ status }) => status)).toEqual([401, 403, 405]);
    expect(server.database.select().from(upgrade).all()).toEqual([]);
  });

  test.each([
    ["for somebody else", { ...DASH, userId: "bia" }],
    ["with its own price", { ...DASH, price: 0 }],
    ["of a hero that does not exist", { ...DASH, hero: "constructor" }],
    ["of a move that has none", { ...DASH, move: "dodge" }],
    ["of level zero", { ...DASH, level: 0 }],
    ["of a level below zero", { ...DASH, level: -1 }],
    ["of half a level", { ...DASH, level: 1.5 }],
    ["after the last level", { ...DASH, level: 6 }],
    ["without a level", { hero: "iceArcher", move: "dash" }],
    ["that is nothing", null],
  ])("%s", async (_, wanted) => {
    const ana = await signUpWith(9000);

    expect((await order(ana.cookie, wanted)).status).toBe(400);
    expect(server.database.select().from(upgrade).all()).toEqual([]);
    expect(server.database.select().from(preference).all()).toEqual([]);
  });
});
