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
