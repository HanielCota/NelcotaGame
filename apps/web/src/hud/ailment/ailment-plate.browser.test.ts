import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;
const PAGE = `<!doctype html>
  <body><p id="ailment" data-ailment="none"><span class="name"></span></p></body>`;

let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL("./ailment-plate.ts", import.meta.url))],
    target: "browser",
  });
  const code = await built.outputs[0]?.text();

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

/** The kind, the name and what is left after showing this player. */
function showing(player: string): string {
  return `(() => {
    show(${player});

    return [plate.dataset.ailment, plate.textContent, plate.style.getPropertyValue("--share")];
  })()`;
}

test(
  "tells what somebody suffers and how much of it is left, and goes away at the end",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate(server.url.href);
    await view.evaluate(`import("/file.js").then(({ createAilmentPlate }) => {
      globalThis.plate = document.getElementById("ailment");
      globalThis.show = createAilmentPlate(plate);
    })`);

    expect(
      await view.evaluate(showing(`{ ailment: { kind: "poisoned" }, ailmentSeconds: 1 }`)),
    ).toEqual(["poisoned", "Envenenada", "0.750"]);
    expect(
      await view.evaluate(showing(`{ ailment: { kind: "rooted" }, ailmentSeconds: 9 }`)),
    ).toEqual(["rooted", "Enraizada", "0.000"]);
    expect(await view.evaluate(showing(`{ ailment: null, ailmentSeconds: 0 }`))).toEqual([
      "none",
      "",
      "0.000",
    ]);
  },
  TEST_MS,
);
