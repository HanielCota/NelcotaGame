import { afterAll, beforeAll, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { readPage } from "../apps/server/src/page";
import { type GameServer, startServer } from "../apps/server/src/server";
import {
  NO_FRIENDSHIPS,
  NO_SHOP,
  NO_UPGRADES,
  NO_WALLETS,
  TEST_PLAYERS,
} from "../apps/server/src/test-players";

/* The page as it is published: the build and the server have to agree on the name of the image. */

/** WhatsApp takes up to 600 KB, but a small image also arrives on a slow phone. */
const MAX_IMAGE_BYTES = 300_000;

const TIMEOUT_MS = 30_000;

let folder: string;
let server: GameServer;

/** The answer to a host that is not a page of the internet, as somebody who tests the server sends. */
async function askAs(host: string): Promise<string> {
  const answer = Promise.withResolvers<string>();
  let received = "";

  await Bun.connect({
    hostname: "127.0.0.1",
    port: Number(server.url.port),
    socket: {
      open(socket) {
        socket.write(`GET / HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`);
      },
      data(_, bytes) {
        received += bytes.toString();
      },
      close() {
        answer.resolve(received);
      },
    },
  });

  return await answer.promise;
}

/** Gives what the page says under each name, and fails if it says nothing. */
async function readTags(address: URL): Promise<(name: string) => string> {
  const tags = new Map<string, string>();
  const answer = await fetch(address, { signal: AbortSignal.timeout(5000) });

  await new HTMLRewriter()
    .on("meta[property], meta[name]", {
      element(tag) {
        const name = tag.getAttribute("property") ?? tag.getAttribute("name") ?? "";

        tags.set(name, tag.getAttribute("content") ?? "");
      },
    })
    .transform(answer)
    .text();

  return (name) => {
    const content = tags.get(name) ?? "";

    if (content === "") {
      throw new Error(`The page has no "${name}".`);
    }

    return content;
  };
}

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "nelcota-preview-"));

  await Bun.write(join(folder, "old-12345678.js"), "obsolete");
  await Bun.write(join(folder, ".assets"), "old-12345678.js");
  await Bun.write(join(folder, "unrelated.txt"), "private");

  const build = Bun.spawn(["bun", "run", "build:page", `--outdir=${folder}`], {
    cwd: join(import.meta.dir, ".."),
    stdout: "ignore",
    stderr: "pipe",
  });

  if ((await build.exited) !== 0) {
    throw new Error(await new Response(build.stderr).text());
  }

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
}, TIMEOUT_MS);

afterAll(async () => {
  await server.stop();
  await rm(folder, { recursive: true });
});

test("the image of the preview opens, light and in the size that the page tells", async () => {
  const read = await readTags(server.url);
  const image = await fetch(read("og:image"), { signal: AbortSignal.timeout(5000) });
  const picture = await image.bytes();
  const { width, height, format } = await new Bun.Image(picture).metadata();

  expect(image.status).toBe(200);
  expect(image.headers.get("content-type")).toBe(read("og:image:type"));
  expect(picture.length).toBeLessThan(MAX_IMAGE_BYTES);
  expect(format).toBe("jpeg");
  expect(String(width)).toBe(read("og:image:width"));
  expect(String(height)).toBe(read("og:image:height"));
});

test.each(["og:title", "og:description"])("an invite has its own words in %s", async (name) => {
  const [game, invite] = await Promise.all([
    readTags(server.url),
    readTags(new URL("/?sala=ABCDEFGH", server.url)),
  ]);

  expect(invite(name)).not.toBe(game(name));
  expect(invite("og:url")).toEndWith("/?sala=ABCDEFGH");
});

test("a strange host does not break the page nor enter it as code", async () => {
  const [broken, odd] = await Promise.all([askAs(`a"><script>`), askAs("a&b.test")]);

  expect(broken).toStartWith("HTTP/1.1 200");
  expect(broken).not.toContain(`a"><script>`);
  expect(odd).toStartWith("HTTP/1.1 200");
});

async function readLinks(invite: URL): Promise<(rel: string) => URL> {
  const links = new Map<string, string>();

  await new HTMLRewriter()
    .on("link[rel]", {
      element(link) {
        links.set(link.getAttribute("rel") ?? "", link.getAttribute("href") ?? "");
      },
    })
    .transform(await fetch(invite, { signal: AbortSignal.timeout(5000) }))
    .text();

  return (rel) => {
    const href = links.get(rel);

    if (href === undefined || href === "") {
      throw new Error(`Missing link for ${rel}.`);
    }

    return new URL(href, invite);
  };
}

test("installing from a room starts at home with the game icons", async () => {
  const invite = new URL("/?sala=ABCDEFGH", server.url);
  const link = await readLinks(invite);
  const manifest = await fetch(link("manifest"), { signal: AbortSignal.timeout(5000) });

  expect(manifest.headers.get("content-type")).toStartWith("application/manifest+json");
  expect(await manifest.json()).toMatchObject({
    name: "Caju Bravo",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    icons: [192, 512].map((size) => ({
      src: `/icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  });

  await Promise.all([
    checkIcon(link("icon"), 192),
    checkIcon(link("apple-touch-icon"), 180),
    checkIcon(new URL("/icon-192.png", invite), 192),
    checkIcon(new URL("/icon-512.png", invite), 512),
  ]);
});

async function checkIcon(address: URL, size: number): Promise<void> {
  const image = await fetch(address, { signal: AbortSignal.timeout(5000) });

  expect(image.headers.get("content-type")).toStartWith("image/png");
  expect(await new Bun.Image(await image.bytes()).metadata()).toMatchObject({
    width: size,
    height: size,
    format: "png",
  });
}

test("the browser can check for a new worker at the same address", async () => {
  const worker = await fetch(new URL("/worker.js", server.url), {
    signal: AbortSignal.timeout(5000),
  });

  expect(worker.status).toBe(200);
  expect(worker.headers.get("content-type")).toContain("javascript");
  expect(worker.headers.get("cache-control")).toBe("no-cache");
});

test("a new build retires its previous bundle and only serves its own files", async () => {
  expect(await Bun.file(join(folder, "old-12345678.js")).exists()).toBe(false);
  expect(await Bun.file(join(folder, "unrelated.txt")).text()).toBe("private");
  expect(
    (await fetch(new URL("/unrelated.txt", server.url), { signal: AbortSignal.timeout(5000) }))
      .status,
  ).toBe(404);
});
