import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;
const PAGE = `<!doctype html><ul id="party"></ul>`;
const LINES = `[...document.querySelectorAll("#party li")].map((line) => [
  line.textContent,
  line.querySelector(".role img").alt,
  line.style.getPropertyValue("--share"),
  line.style.getPropertyValue("--gone"),
  line.style.getPropertyValue("--cover"),
])`;

let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL("./party.ts", import.meta.url))],
    target: "browser",
  });
  const code = await built.outputs.find(({ kind }) => kind === "entry-point")?.text();

  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    routes: {
      "/": new Response(PAGE, { headers: { "content-type": "text/html" } }),
      "/file.js": new Response(code, { headers: { "content-type": "text/javascript" } }),
    },
  });
});

afterAll(async () => {
  await server.stop(true);
});

test(
  "each friend has the name, the class and the health that is left, until they leave",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });
    const show = async (friends: readonly object[]): Promise<void> => {
      await view.evaluate(`void showParty(${JSON.stringify(friends)})`);
    };

    const bia = {
      nickname: "Bia",
      isAway: false,
      isDown: false,
      hero: "swordswoman",
      share: 0.35,
      gone: 0.2,
      cover: 0,
    };
    const caio = {
      nickname: "Caio",
      isAway: false,
      isDown: false,
      hero: "iceArcher",
      share: 1,
      gone: 0,
      cover: 0.25,
    };

    await view.navigate(server.url.href);
    await view.evaluate(`import("/file.js").then(({ createParty }) => {
      globalThis.showParty = createParty(document.getElementById("party"));
    })`);
    await show([bia, caio]);

    expect(await view.evaluate(LINES)).toEqual([
      ["Bia", "Espadachim", "0.350", "0.200", "0.000"],
      ["Caio", "Arqueira", "1.000", "0.000", "0.250"],
    ]);

    await show([{ ...bia, share: 0, isDown: true }]);

    expect(await view.evaluate(LINES)).toEqual([
      ["Bia caiu", "Espadachim", "0.000", "0.200", "0.000"],
    ]);
  },
  TEST_MS,
);
