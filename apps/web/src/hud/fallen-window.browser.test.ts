import { afterAll, beforeAll, expect, test } from "bun:test";

const TEST_MS = 20_000;
const PAGE = `<!doctype html>
  <body>
    <button id="before">Antes</button>
    <dialog id="fallen"><button id="rise">Levantar</button></dialog>
  </body>`;

/** Shows somebody who stands, or who fell this many steps ago. */
const STANDING = `show({ action: { kind: "free" } })`;
const JUST_FELL = `show({ action: { kind: "fallen", steps: 5 } })`;
const ON_THE_GROUND = `show({ action: { kind: "fallen", steps: 600 } })`;

const IS_OPEN = `document.getElementById("fallen").open`;
const FOCUS = "document.activeElement.id";

let server: ReturnType<typeof Bun.serve>;

beforeAll(async () => {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL("./fallen-window.ts", import.meta.url))],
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

async function openWindow(): Promise<Bun.WebView> {
  const view = new Bun.WebView({ backend: { type: "chrome", url: false } });

  await view.navigate(server.url.href);
  await view.evaluate(`import("/file.js").then(({ createFallenWindow }) => {
    const rise = document.getElementById("rise");

    document.getElementById("before").focus(); // "autofocus" waits for a picture, which may come late
    globalThis.asked = 0;
    globalThis.show = createFallenWindow(document.getElementById("fallen"), rise);
    rise.addEventListener("click", () => (asked += 1));
  })`);

  return view;
}

test(
  "opens only when the body is on the ground, and gives the focus back when it stands",
  async () => {
    await using view = await openWindow();

    await view.evaluate(`void (${STANDING}, ${JUST_FELL})`);

    expect(await view.evaluate(IS_OPEN)).toBe(false);

    await view.evaluate(`void (${ON_THE_GROUND}, ${ON_THE_GROUND})`);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(FOCUS)).toBe("rise");

    await view.evaluate(`void ${STANDING}`);

    expect(await view.evaluate(IS_OPEN)).toBe(false);
    expect(await view.evaluate(FOCUS)).toBe("before");
  },
  TEST_MS,
);

test(
  "Esc asks to rise, and the window stays while the match does not answer",
  async () => {
    await using view = await openWindow();
    const escape = { code: "Escape", key: "Escape", windowsVirtualKeyCode: 27 };

    await view.evaluate(`void ${ON_THE_GROUND}`);
    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...escape });
    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...escape });

    expect(await view.evaluate("asked")).toBe(1);

    await view.evaluate(`void ${ON_THE_GROUND}`);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
  },
  TEST_MS,
);
