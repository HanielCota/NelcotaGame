import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;
const PAGE = `<!doctype html><div id="retreat-signs"><p hidden>Recuperando vida</p></div>`;
const SIGNS = `[...document.querySelectorAll("#retreat-signs p")].map(({ hidden, textContent, style }) => [hidden, textContent, style.translate])`;

let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL("./retreat-signs.ts", import.meta.url))],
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
  "each boss that heals has a sign over it, which goes away with the end of the retreat",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate(server.url.href);
    await view.evaluate(`import("/file.js").then(({ createRetreatSigns }) => {
      globalThis.show = createRetreatSigns(document.getElementById("retreat-signs"));
    })`);

    expect(await view.evaluate(SIGNS)).toEqual([]);

    await view.evaluate(
      `void show([{ id: "a", place: { x: 10, y: 20 } }, { id: "b", place: { x: 30, y: 40 } }])`,
    );
    await view.evaluate(`void show([{ id: "b", place: { x: 35, y: 45 } }])`);

    expect(await view.evaluate(SIGNS)).toEqual([[false, "Recuperando vida", "35px 45px"]]);

    await view.evaluate(`void show([])`);

    expect(await view.evaluate(SIGNS)).toEqual([]);
  },
  TEST_MS,
);
