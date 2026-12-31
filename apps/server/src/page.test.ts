import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readPage } from "./page";
import { type GameServer, startServer } from "./server";
import { NO_FRIENDSHIPS, NO_SHOP, NO_UPGRADES, NO_WALLETS, TEST_PLAYERS } from "./test-players";

const SCRIPT = "play();".repeat(100);

let folder: string;
let server: GameServer;

async function ask(path: string, headers: Record<string, string> = {}): Promise<Response> {
  return await fetch(new URL(path, server.url), { headers, signal: AbortSignal.timeout(2000) });
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "nelcota-page-"));
  await Promise.all([
    Bun.write(`${folder}/index.html`, "<!doctype html><title>Campina</title>"),
    Bun.write(`${folder}/index-abc.js`, SCRIPT),
    Bun.write(`${folder}/cover-abc.webp`, new Uint8Array(4096)),
  ]);
  server = startServer({
    hostname: "127.0.0.1",
    port: 0,
    friendships: NO_FRIENDSHIPS,
    players: TEST_PLAYERS,
    wallets: NO_WALLETS,
    upgrades: NO_UPGRADES,
    shop: NO_SHOP,
    page: await readPage(folder),
  });
});

afterAll(async () => {
  await server.stop();
  await rm(folder, { recursive: true });
});

test("the page is asked for again at each visit, even with an invite", async () => {
  const answer = await ask("/?sala=ABCDEFGH");

  expect(await answer.text()).toContain("Campina");
  expect(answer.headers.get("content-type")).toStartWith("text/html");
  expect(answer.headers.get("cache-control")).toBe("no-cache");
  expect(answer.headers.get("content-security-policy")).toContain("default-src 'self'");
});

test.each([
  ["gzip, deflate, br", "br"],
  ["gzip, deflate", "gzip"],
  ["identity", null],
  ["br;q=0, gzip", "gzip"],
  ["gzip;q=0, br;q=0, identity", null],
  ["br;q=0.2, GZIP;q=0.9", "gzip"],
  ["identity;q=1, gzip;q=0.5", null],
  ["br;q=0, *;q=1", "gzip"],
  ["zebra", null],
])("a file with its own name is kept, and who accepts %s gets it as %s", async (accepts, sent) => {
  const answer = await ask("/index-abc.js", { "accept-encoding": accepts });

  expect(await answer.text()).toBe(SCRIPT);
  expect(answer.headers.get("content-encoding")).toBe(sent);
  expect(answer.headers.get("cache-control")).toContain("immutable");
});

test.each(["/package.json", "/..%2Fpackage.json", "/index.html/x"])(
  "nothing else is given: %s",
  async (path) => {
    expect((await ask(path)).status).toBe(404);
  },
);

test("encoded images stay in their original format even when compression is accepted", async () => {
  const answer = await ask("/cover-abc.webp", { "accept-encoding": "br, gzip" });

  expect(answer.headers.get("content-encoding")).toBeNull();
  expect(answer.headers.get("content-type")).toBe("image/webp");
  expect(await answer.bytes()).toEqual(new Uint8Array(4096));
});

test("the health of the server still answers beside the page", async () => {
  expect(await (await ask("/health")).json()).toEqual({ rooms: 0 });
});

test("a folder without the page stops the start with the reason", async () => {
  await expect(readPage(join(import.meta.dir, "rooms"))).rejects.toThrow("bun run build");
});

test("the page never sends a refused compression", async () => {
  const answer = await ask("/", { "accept-encoding": "gzip;q=0, br;q=0, identity" });

  expect(answer.headers.get("content-encoding")).toBeNull();
  expect(await answer.text()).toContain("Campina");
});

test.each(["/", "/index-abc.js", "/cover-abc.webp"])(
  "rejects an impossible encoding for %s",
  async (path) => {
    expect((await ask(path, { "accept-encoding": "*;q=0" })).status).toBe(406);
  },
);
