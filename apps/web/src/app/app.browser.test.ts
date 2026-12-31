import { afterAll, beforeAll, expect, test } from "bun:test";

import page from "./index.html";
import { openPage, waitUntil } from "./test-page";

const TEST_MS = 40_000;

/** Small, because without a graphics card each picture takes long. */
const WIDTH = 480;
const HEIGHT = 270;

let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    development: false,
    routes: { "/": page },
  });
});

afterAll(async () => {
  await server.stop(true);
});

test(
  "draws the meadow on a phone 320px wide, without going past the edge",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate("about:blank");
    await view.resize(320, 640);
    await view.navigate(server.url.href);
    await waitUntil(view, `document.querySelector("#game canvas") !== null`);
    await waitUntil(view, `document.getElementById("status").textContent === ""`);

    expect(await view.evaluate("innerWidth")).toBe(320);
    expect(await view.evaluate("document.documentElement.scrollWidth")).toBe(320);
    expect(await view.evaluate(`document.querySelector("#game canvas").clientWidth`)).toBe(320);
  },
  TEST_MS,
);

test(
  "draws more pixels than a common screen shows, so thin outlines do not break into dots",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate("about:blank");
    await view.resize(WIDTH, HEIGHT);
    await view.navigate(server.url.href);
    await waitUntil(view, `document.querySelector("#game canvas") !== null`);

    const drawnPerPixel = await view.evaluate(
      `document.querySelector("#game canvas").width / document.querySelector("#game canvas").clientWidth`,
    );

    expect(await view.evaluate("devicePixelRatio")).toBe(1);
    expect(drawnPerPixel).toBeCloseTo(1.5, 1);
  },
  TEST_MS,
);

test(
  "tells the player what to do when the meadow does not load",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate("about:blank");
    await view.cdp("Network.enable");
    await view.cdp("Network.setBlockedURLs", { urls: ["*.glb"] });
    await view.navigate(server.url.href);
    await waitUntil(
      view,
      `document.getElementById("status").textContent.includes("Recarregue a página")`,
    );

    expect(await view.evaluate(`document.querySelector("#game canvas")`)).toBeNull();
  },
  TEST_MS,
);

const IS_LOADING = `!document.getElementById("loading").hidden`;

/** Writes down each step of the bar: what it tells, and how much of it is painted. */
const WATCH_BAR = `
  globalThis.steps = [];
  document.addEventListener("DOMContentLoaded", () => {
    const bar = document.getElementById("loading-bar");

    globalThis.wasLoading = ${IS_LOADING};

    new MutationObserver(() => {
      const painted = Number(getComputedStyle(bar.querySelector(".left")).getPropertyValue("--share"));

      steps.push({ told: Number(bar.ariaValueNow), painted: Math.round(painted * 100) });
    }).observe(bar, { attributeFilter: ["aria-valuenow"] });
  });
`;

test(
  "the bar fills while the meadow loads, and leaves when the game is ready",
  async () => {
    await using view = await openPage(server.url.href, {
      width: WIDTH,
      height: HEIGHT,
      script: WATCH_BAR,
      isReady: `!(${IS_LOADING})`,
    });

    expect(await view.evaluate("wasLoading")).toBe(true);

    const told = await view.evaluate("steps.map(({ told }) => told)");

    expect(await view.evaluate("steps.length")).toBeGreaterThan(10);
    expect(await view.evaluate("steps.at(-1).told")).toBe(100);
    expect(await view.evaluate("steps.map(({ told }) => told).sort((a, b) => a - b)")).toEqual(
      told,
    );
    expect(await view.evaluate("steps.map(({ painted }) => painted)")).toEqual(told);
    expect(await view.evaluate(`document.getElementById("lobby").hidden`)).toBe(false);
  },
  TEST_MS,
);

test(
  "the button of who could not load the meadow opens it again, also on a small phone",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });
    const isOffered = `document.getElementById("loading-retry")?.hidden === false`;
    // The button opens the page again, and for a moment the new one has no elements.
    const isOpen = `document.getElementById("loading-retry")?.hidden === true
      && document.getElementById("loading")?.hidden === true`;

    await view.navigate("about:blank");
    await view.resize(320, 480);
    await view.cdp("Network.enable");
    await view.cdp("Network.setBlockedURLs", { urls: ["*.glb"] });
    await view.navigate(server.url.href);
    await waitUntil(view, isOffered);

    expect(
      await view.evaluate(`(() => {
        const problem = document.getElementById("status").getBoundingClientRect();
        const button = document.getElementById("loading-retry").getBoundingClientRect();

        return problem.top >= 0 && problem.bottom <= button.top && button.bottom <= innerHeight;
      })()`),
    ).toBe(true);

    await view.cdp("Network.setBlockedURLs", { urls: [] });
    await view.evaluate(`document.getElementById("loading-retry").click()`);
    await waitUntil(view, isOpen);

    expect(await view.evaluate(`document.getElementById("lobby").hidden`)).toBe(false);
  },
  TEST_MS,
);

test(
  "the mouse shows the cursor of the game, which answers a button and a click",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });
    const cursorOf = async (selector: string): Promise<unknown> =>
      await view.evaluate(`getComputedStyle(document.querySelector("${selector}")).cursor`);

    await view.navigate(server.url.href);

    const ground = await cursorOf("#game");
    const button = await cursorOf("#open-map");

    expect(ground).toMatch(/^url\(.+\) 1 1, default$/);
    expect(button).toMatch(/^url\(.+\) 1 1, pointer$/);
    expect(button).not.toBe(ground);

    // A browser ignores a drawing that it cannot open, and drops a big one near the edges.
    const size = await view.evaluate(`(async () => {
      const image = new Image();

      image.src = getComputedStyle(document.getElementById("game")).cursor.split('"')[1];
      await image.decode();

      return [image.naturalWidth, image.naturalHeight];
    })()`);

    expect(size).toEqual([32, 32]);

    const mouse = { x: 100, y: 100, button: "left", clickCount: 1 };

    await view.cdp("Input.dispatchMouseEvent", { ...mouse, type: "mousePressed" });

    expect(await cursorOf("#game")).not.toBe(ground);

    await view.cdp("Input.dispatchMouseEvent", { ...mouse, type: "mouseReleased" });

    expect(await cursorOf("#game")).toBe(ground);
  },
  TEST_MS,
);

test(
  "who asks the system for more contrast keeps their own cursor",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate("about:blank");
    await view.cdp("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-contrast", value: "more" }],
    });
    await view.navigate(server.url.href);

    expect(await view.evaluate(`getComputedStyle(document.getElementById("game")).cursor`)).toBe(
      "auto",
    );
  },
  TEST_MS,
);
