import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { ACCOUNTS_PATH } from "@nelcota/protocol";

import {
  newAccount,
  readSession,
  signUp,
  startTestServer,
  type TestServer,
  TestVisitor,
} from "./test-accounts";

const OTHER_SITE = "https://example.com";

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

test("an old account form cannot rename the new owner of the cookie", async () => {
  const ana = await signUp(server);
  const old = new TestVisitor(server, { "x-game-account": "another-account" });

  old.cookie = ana.cookie;

  expect((await old.ask("/update-user", { name: "Other" })).status).toBe(401);
  expect(await readSession(ana)).toMatchObject({ user: { name: "Ana" } });
});

test("only the cookie carries a session token and private answers are never cached", async () => {
  const visitor = new TestVisitor(server);
  const created = await visitor.ask("/sign-up/email", newAccount("Ana"));
  const session = await visitor.ask("/get-session");

  expect(await created.json()).not.toHaveProperty("token");
  expect(await session.json()).not.toHaveProperty("session.token");
  expect(session.headers.get("cache-control")).toBe("no-store");
  expect(created.headers.get("cache-control")).toBe("no-store");
});

describe("the server refuses", () => {
  test("a cookie that somebody changed", async () => {
    const visitor = await signUp(server);

    visitor.cookie = `${visitor.cookie.slice(0, -4)}AAAA`;

    expect(await readSession(visitor)).toBeNull();
  });

  test("the page of another site, which also cannot read the answers", async () => {
    const { cookie } = await signUp(server);
    const stranger = new TestVisitor(server, { origin: OTHER_SITE });

    stranger.cookie = cookie;

    const signOut = await stranger.ask("/sign-out", {});
    const session = await stranger.ask("/get-session");

    expect(signOut.status).toBe(403);
    expect(session.headers.get("access-control-allow-origin")).toBeNull();
  });

  test("the paths that the page does not use", async () => {
    const visitor = await signUp(server);
    const answers = await Promise.all(
      ["/list-sessions", "/revoke-session", "/update-session", "/is-username-available"].map(
        (path) => visitor.ask(path, { name: "Bia" }),
      ),
    );

    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
  });

  test("who tries many passwords, even with an address that they made up", async () => {
    const statuses: number[] = [];

    for (let attempt = 0; attempt < 21; attempt += 1) {
      const visitor = new TestVisitor(server, {
        "x-forwarded-for": `10.0.0.${attempt}, 203.0.113.7`,
        "x-visitor-address": `10.0.0.${attempt}`,
      });
      // eslint-disable-next-line no-await-in-loop -- the order of the attempts is what matters
      const { status } = await visitor.ask("/sign-in/username", {
        username: "ana",
        password: "nothing1",
      });

      statuses.push(status);
    }

    expect(statuses.slice(0, 20)).toEqual(Array.from({ length: 20 }, () => 401));
    expect(statuses.at(-1)).toBe(429);
  });
});

describe("the page of another port of the same machine", () => {
  const PAGE = "http://127.0.0.1:4180";
  const path = `${ACCOUNTS_PATH}/get-session`;

  async function askPermission(target: TestServer): Promise<string | null> {
    const response = await fetch(new URL(path, target.url), {
      method: "OPTIONS",
      headers: { origin: PAGE },
      signal: AbortSignal.timeout(2000),
    });

    return response.headers.get("access-control-allow-origin");
  }

  test("is heard while the game is developed, and not after it is published", async () => {
    const published = startTestServer({ isPageElsewhere: false });

    expect(await askPermission(server)).toBe(PAGE);
    expect(await askPermission(published)).toBeNull();

    await published.stop();
  });
});
