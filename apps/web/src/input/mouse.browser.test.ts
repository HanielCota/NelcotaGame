import { afterAll, expect, test } from "bun:test";

const PAGE = `<!doctype html>
  <body style="margin: 0">
    <div id="box" style="height: 200px"></div>
    <button style="display: block; height: 100px">Rolar</button>
  </body>`;

const built = await Bun.build({
  entrypoints: [Bun.fileURLToPath(new URL("mouse.ts", import.meta.url))],
  target: "browser",
});
const code = await built.outputs[0]?.text();
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  routes: {
    "/": new Response(PAGE, { headers: { "content-type": "text/html" } }),
    "/mouse.js": new Response(code, { headers: { "content-type": "text/javascript" } }),
  },
});

afterAll(async () => {
  await server.stop(true);
});

test("the mouse counts over the game, and not over a button or when a finger touches", async () => {
  await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });
  const moveTo = async (x: number, y: number): Promise<unknown> => {
    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });

    return await view.evaluate("readMouse()");
  };

  await view.navigate(server.url.href);
  await view.evaluate(`import("/mouse.js").then(({ listenToMouse }) => {
    globalThis.readMouse = listenToMouse(document.getElementById("box"));
  })`);

  expect(await view.evaluate("readMouse()")).toBeNull();
  expect(await moveTo(30, 40)).toEqual({ x: 30, y: 40 });
  expect(await moveTo(30, 250)).toBeNull();
  expect(await moveTo(31, 41)).toEqual({ x: 31, y: 41 });

  await view.evaluate(`document.getElementById("box").dispatchEvent(
    new PointerEvent("pointerdown", { pointerType: "touch", clientX: 5, clientY: 5 }))`);

  expect(await view.evaluate("readMouse()")).toBeNull();
}, 20_000);
