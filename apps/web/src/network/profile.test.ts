import { afterEach, expect, test } from "bun:test";

import { NO_LEVELS } from "@nelcota/game";
import { readPreferences, type UpgradeOrder } from "@nelcota/protocol";

import { connectToProfile } from "./profile";

let server: ReturnType<typeof Bun.serve> | undefined;

afterEach(async () => {
  await server?.stop(true);
});

const ORDER: UpgradeOrder = { hero: "iceArcher", move: "dash", level: 1 };

function answerWith(answer: (request: Request) => Response | Promise<Response>): string {
  server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: answer });

  return server.url.href;
}

test("a page sends the account it expects and ignores a response to the previous account", async () => {
  const release = Promise.withResolvers<void>();
  const seen = Promise.withResolvers<string | null>();
  const line = connectToProfile(
    answerWith(async (request) => {
      seen.resolve(request.headers.get("x-game-account"));
      await release.promise;

      return new Response(null, { status: 204 });
    }),
  );

  line.follow("ana");

  const saving = line.save({ quality: "light" });

  expect(await seen.promise).toBe("ana");
  line.follow("bia");
  release.resolve();
  expect(await saving).toBe(false);
});

test("reads the profile, and sends only what changed and what was ordered", async () => {
  const profile = {
    coins: 12,
    preferences: readPreferences({ quality: "light" }),
    levels: {
      swordswoman: NO_LEVELS,
      iceArcher: { ...NO_LEVELS, dash: 1 },
      vampireMaid: NO_LEVELS,
      eclipseMage: NO_LEVELS,
      bonfireMage: NO_LEVELS,
      gravityMage: NO_LEVELS,
      leafSwordsman: NO_LEVELS,
      stormRunner: NO_LEVELS,
    },
    goods: {
      drinks: 2,
      purchases: 2,
      outfits: ["pitanga" as const],
      worn: {
        swordswoman: null,
        iceArcher: "pitanga" as const,
        vampireMaid: null,
        eclipseMage: null,
        bonfireMage: null,
        gravityMage: null,
        leafSwordsman: null,
        stormRunner: null,
      },
    },
  };
  const heard: string[] = [];
  const line = connectToProfile(
    answerWith(async (request) => {
      heard.push(`${request.method} ${new URL(request.url).pathname} ${await request.text()}`);

      return Response.json(profile);
    }),
  );

  expect(await line.read()).toEqual(profile);
  expect(await line.save({ hasShake: false })).toBe(true);
  expect(await line.improve(ORDER)).toEqual(profile);
  expect(await line.order({ kind: "drinks", count: 2, purchase: 2 })).toEqual(profile);
  expect(heard).toEqual([
    "GET /api/profile ",
    'PATCH /api/profile {"hasShake":false}',
    'POST /api/profile/upgrades {"hero":"iceArcher","move":"dash","level":1}',
    'POST /api/profile/shop {"kind":"drinks","count":2,"purchase":2}',
  ]);
});

test.each([
  ["refuses", () => Response.json({ code: "SIGNED_OUT" }, { status: 401 })],
  ["breaks", () => new Response("no", { status: 500 })],
])("a server that %s kept nothing and told nothing", async (_, answer) => {
  const line = connectToProfile(answerWith(answer));

  expect([
    await line.read(),
    await line.save({ hasShake: false }),
    await line.improve(ORDER),
  ]).toEqual([null, false, null]);
});

test("an answer that is not a profile is the same as none", async () => {
  const line = connectToProfile(answerWith(() => Response.json({ coins: -5 })));

  expect(await line.read()).toBeNull();
});

test("without a server, nothing is told or kept", async () => {
  const line = connectToProfile("http://127.0.0.1:1/api/profile");

  expect([
    await line.read(),
    await line.save({ hasShake: false }),
    await line.improve(ORDER),
  ]).toEqual([null, false, null]);
});
