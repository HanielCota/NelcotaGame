import { afterAll, expect, test } from "bun:test";

const built = await Bun.build({
  entrypoints: [Bun.fileURLToPath(new URL("zoom.ts", import.meta.url))],
  target: "browser",
});
const code = await built.outputs[0]?.text();
const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  routes: {
    "/": new Response("<!doctype html>", { headers: { "content-type": "text/html" } }),
    "/zoom.js": new Response(code, { headers: { "content-type": "text/javascript" } }),
  },
});

afterAll(async () => {
  await server.stop(true);
});

test("one turn of the wheel is about one step, in whatever the browser counts it", async () => {
  await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });
  const turn = async (deltaY: number, unit: string): Promise<unknown> =>
    await view.evaluate(`document.body.dispatchEvent(
      new WheelEvent("wheel", { deltaY: ${deltaY}, deltaMode: WheelEvent.${unit} })), takeZoom()`);

  await view.navigate(server.url.href);
  await view.evaluate(`import("/zoom.js").then(({ listenToZoom }) => {
    globalThis.takeZoom = listenToZoom(document.body);
  })`);

  expect(await turn(100, "DOM_DELTA_PIXEL")).toBe(1);
  expect(await turn(3, "DOM_DELTA_LINE")).toBeCloseTo(1, 1);
  expect(await turn(-1, "DOM_DELTA_PAGE")).toBe(-1);

  // Whoever sprints holds Shift, and the wheel still has to work.
  expect(
    await view.evaluate(`document.body.dispatchEvent(
      new WheelEvent("wheel", { deltaX: 100, shiftKey: true })), takeZoom()`),
  ).toBe(1);
}, 20_000);
