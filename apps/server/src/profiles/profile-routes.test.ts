import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { NO_LEVELS } from "@nelcota/game";
import { PROFILE_PATH, readPreferences, readProfile } from "@nelcota/protocol";

import {
  PASSWORD,
  signUp,
  startTestServer,
  type TestServer,
  type TestVisitor,
} from "../accounts/test-accounts";
import { NO_SHOP } from "../test-players";
import { preference, wallet } from "./tables";
import { createWallets } from "./wallets";

const NOTHING_CHOSEN = readPreferences();
const NO_HERO_LEVELS = {
  swordswoman: NO_LEVELS,
  iceArcher: NO_LEVELS,
  vampireMaid: NO_LEVELS,
  eclipseMage: NO_LEVELS,
  bonfireMage: NO_LEVELS,
  gravityMage: NO_LEVELS,
  leafSwordsman: NO_LEVELS,
  stormRunner: NO_LEVELS,
};

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

interface Asked {
  readonly cookie?: string;
  readonly change?: unknown;
  readonly origin?: string;
  readonly method?: string;
}

async function ask({
  cookie = "",
  change,
  origin = server.url.origin,
  method = change === undefined ? "GET" : "PATCH",
}: Asked): Promise<Response> {
  return await fetch(new URL(PROFILE_PATH, server.url), {
    method,
    headers: { cookie, ...(origin === "" ? {} : { origin }) },
    ...(change === undefined
      ? {}
      : { body: typeof change === "string" ? change : JSON.stringify(change) }),
    signal: AbortSignal.timeout(5000),
  });
}

async function read({ cookie }: TestVisitor): Promise<ReturnType<typeof readProfile>> {
  return readProfile(await (await ask({ cookie })).text());
}

const SLIDERS = { hudSize: 75, musicVolume: 0, soundVolume: 100 };

describe("the profile", () => {
  test("starts without coins and choices, and keeps each change", async () => {
    const ana = await signUp(server);

    expect(await read(ana)).toEqual({
      coins: 0,
      preferences: NOTHING_CHOSEN,
      levels: NO_HERO_LEVELS,
      goods: NO_SHOP.read(""),
    });

    const answers = [
      await ask({
        cookie: ana.cookie,
        change: { hero: "iceArcher", hasShake: false },
      }),
      await ask({ cookie: ana.cookie, change: { hasShake: true, ...SLIDERS } }),
      await ask({ cookie: ana.cookie, change: {} }),
    ];

    expect(answers.map(({ status }) => status)).toEqual([204, 204, 204]);
    expect((await read(ana))?.preferences).toEqual({
      ...NOTHING_CHOSEN,
      hero: "iceArcher",
      hasShake: true,
      ...SLIDERS,
    });
  });

  test("is only of its own person", async () => {
    const [ana, bia] = [await signUp(server, "Ana"), await signUp(server, "Bia")];

    await ask({ cookie: ana.cookie, change: { quality: "light" } });

    expect((await read(bia))?.preferences).toEqual(NOTHING_CHOSEN);
  });

  test("is never kept by the browser", async () => {
    const { cookie } = await signUp(server);

    expect((await ask({ cookie })).headers.get("cache-control")).toBe("no-store");
  });

  test("leaves with the account", async () => {
    const ana = await signUp(server);
    const { cookie } = ana;

    await ask({ cookie, change: { quality: "light" } });

    createWallets(server.database).pay(
      new Map(
        server.database
          .select()
          .from(preference)
          .all()
          .map(({ userId }) => [userId, 5]),
      ),
    );
    expect(server.database.select().from(wallet).all()).toHaveLength(1);

    await ana.ask("/delete-user", { password: PASSWORD });

    expect(server.database.select().from(preference).all()).toEqual([]);
    expect(server.database.select().from(wallet).all()).toEqual([]);
    expect((await ask({ cookie })).status).toBe(401);
  });

  test("does not trust an old hero that is still in the database", async () => {
    const ana = await signUp(server);

    await ask({ cookie: ana.cookie, change: { hero: "iceArcher", hasNumbers: false } });
    server.database.update(preference).set({ hero: "hunter" }).run();

    expect((await read(ana))?.preferences).toEqual({ ...NOTHING_CHOSEN, hasNumbers: false });
  });
});

test("keeps what makes the game lighter, also when it is turned off or zero", async () => {
  const ana = await signUp(server);
  const change = {
    hasTeamEffects: false,
    hasShadows: false,
    hasDecoration: false,
    sharpness: 50,
    frameLimit: 0,
  } as const;

  await ask({ cookie: ana.cookie, change });

  expect((await read(ana))?.preferences).toEqual({ ...NOTHING_CHOSEN, ...change });
});

test("the account keeps the frame rate and ping switches independently", async () => {
  const ana = await signUp(server);

  await ask({ cookie: ana.cookie, change: { hasFps: true, hasPing: true } });
  await ask({ cookie: ana.cookie, change: { hasPing: false } });

  expect((await read(ana))?.preferences).toMatchObject({ hasFps: true, hasPing: false });
});

test("an old tab cannot save its choices after the browser changes accounts", async () => {
  const ana = await signUp(server);
  const bia = await signUp(server, "Bia");
  const before = await read(bia);
  const answer = await fetch(new URL(PROFILE_PATH, server.url), {
    method: "PATCH",
    headers: { origin: server.url.origin, cookie: bia.cookie, "x-game-account": "another-account" },
    body: JSON.stringify({ hasShake: false }),
    signal: AbortSignal.timeout(2000),
  });

  expect(answer.status).toBe(401);
  expect(await read(bia)).toEqual(before);
  expect(await read(ana)).toEqual(before);
});

test("a different port on the published host cannot change the profile", async () => {
  const published = startTestServer({ isPageElsewhere: false });

  try {
    const change = async (origin: string): Promise<number> =>
      (
        await fetch(new URL(PROFILE_PATH, published.url), {
          method: "PATCH",
          headers: { origin },
          body: "{}",
          signal: AbortSignal.timeout(2000),
        })
      ).status;

    expect(await change("http://127.0.0.1:4180")).toBe(403);
    expect(await change("https://game.example.com:444")).toBe(403);
    expect(await change("https://game.example.com")).toBe(401);
  } finally {
    await published.stop();
  }
});

describe("the server refuses", () => {
  test("who is signed out, or made up a cookie", async () => {
    const cookies = ["", "better-auth.session_token=made.up"];
    const answers = await Promise.all(
      cookies.flatMap((cookie) => [ask({ cookie }), ask({ cookie, change: { quality: "light" } })]),
    );

    expect(answers.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
  });

  test.each([
    ["coins", { coins: 1000 }],
    ["somebody else", { userId: "bia", quality: "light" }],
    ["a hero that does not exist", { hero: "constructor" }],
    ["a HUD that nobody could read", { hudSize: 1 }],
    ["a wrong kind of value", { hasShake: "yes" }],
    ["nothing at all", null],
    ["a list", [{ quality: "light" }]],
    ["what is not JSON", "{quality:"],
    ["a giant text", { quality: "light", more: "x".repeat(2000) }],
  ])("a change with %s", async (_, change) => {
    const ana = await signUp(server);

    expect((await ask({ cookie: ana.cookie, change })).status).toBe(400);
    expect(await read(ana)).toEqual({
      coins: 0,
      preferences: NOTHING_CHOSEN,
      levels: NO_HERO_LEVELS,
      goods: NO_SHOP.read(""),
    });
  });

  test("a change from another site, which also cannot read the profile", async () => {
    const { cookie } = await signUp(server);
    const change = { quality: "light" };
    const answers = await Promise.all([
      ask({ cookie, change, origin: "https://example.com" }),
      ask({ cookie, change, origin: "" }),
    ]);
    const seen = await ask({ cookie, origin: "https://example.com" });

    expect(answers.map(({ status }) => status)).toEqual([403, 403]);
    expect(seen.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("another way to ask, and too many changes", async () => {
    const { cookie } = await signUp(server);
    const change = { quality: "light" };

    expect((await ask({ cookie, change, method: "DELETE" })).status).toBe(405);

    const answers = await Promise.all(Array.from({ length: 160 }, () => ask({ cookie, change })));

    expect(answers.filter(({ status }) => status === 429)).toHaveLength(10);
  });
});

test("while the game is developed, a page of another port may change it", async () => {
  const answer = await ask({ origin: "http://127.0.0.1:4180", method: "OPTIONS" });

  expect(answer.status).toBe(204);
  expect(answer.headers.get("access-control-allow-origin")).toBe("http://127.0.0.1:4180");
  expect(answer.headers.get("access-control-allow-methods")).toContain("PATCH");
});
