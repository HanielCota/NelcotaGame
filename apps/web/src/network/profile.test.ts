import { afterEach, expect, test } from "bun:test";

import { readPreferences } from "@nelcota/protocol";

import { connectToProfile } from "./profile";

let server: ReturnType<typeof Bun.serve> | undefined;

afterEach(async () => {
  await server?.stop(true);
});

function answerWith(answer: (request: Request) => Response | Promise<Response>): string {
  server = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: answer });

  return server.url.href;
}

test("reads the coins and the choices, and sends only what changed", async () => {
  const profile = { coins: 12, preferences: readPreferences({ quality: "light" }) };
  const heard: string[] = [];
  const line = connectToProfile(
    answerWith(async (request) => {
      heard.push(`${request.method} ${await request.text()}`);

      return Response.json(profile);
    }),
  );

  expect(await line.read()).toEqual(profile);
  expect(await line.save({ hasShake: false })).toBe(true);
  expect(heard).toEqual(["GET ", 'PATCH {"hasShake":false}']);
});

test.each([
  ["refuses", () => Response.json({ code: "SIGNED_OUT" }, { status: 401 })],
  ["breaks", () => new Response("no", { status: 500 })],
])("a server that %s kept nothing and told nothing", async (_, answer) => {
  const line = connectToProfile(answerWith(answer));

  expect([await line.read(), await line.save({ hasShake: false })]).toEqual([null, false]);
});

test("an answer that is not a profile is the same as none", async () => {
  const line = connectToProfile(answerWith(() => Response.json({ coins: -5 })));

  expect(await line.read()).toBeNull();
});

test("without a server, nothing is told or kept", async () => {
  const line = connectToProfile("http://127.0.0.1:1/api/profile");

  expect([await line.read(), await line.save({ hasShake: false })]).toEqual([null, false]);
});
