import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { createMatch, type HeroKind, PLACES } from "../packages/game/src/game";
import { findPixel } from "./test-camera";
import { openAs } from "./test-game";

const TEST_MS = 90_000; // more than a page may take to open, so the test says what was missing

const pages = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});
const game = startTestServer({ address: "http://localhost:4181" });

afterAll(async () => {
  await Promise.all([pages.stop(true), game.stop()]);
});

/** The pixel where the first training dummy is, for who has just arrived at the ranch. */
function findDummyPixel(width: number, height: number): { x: number; y: number } {
  const [dummy] = createMatch().readSurroundings().dummies;

  if (dummy === undefined) {
    throw new Error("The ranch has no dummies.");
  }

  return findPixel({ width, height, from: PLACES.ranch }, dummy, 0.8);
}

const CURSOR = `getComputedStyle(document.getElementById("game")).cursor`;

function cursorOfButton(id: string): string {
  return `getComputedStyle(document.getElementById("${id}")).cursor`;
}

/** Where the middle of a part of the page is. */
async function middleOf(view: Bun.WebView, id: string): Promise<{ x: number; y: number }> {
  const [x, y] = await view.evaluate<[number, number]>(`(() => {
    const { x, y, width, height } = document.getElementById("${id}").getBoundingClientRect();

    return [x + width / 2, y + height / 2];
  })()`);

  return { x, y };
}

async function openMatch(hero: HeroKind): Promise<Bun.WebView> {
  const view = await openAs(
    { pages, game },
    {
      name: hero,
      width: 1280,
      height: 720,
      isReady: `document.getElementById("status").textContent === "" && document.getElementById("play").ariaDisabled === "false"`,
    },
  );

  await view.evaluate(`document.getElementById("hero-${hero}").click()`);
  await view.evaluate(`document.getElementById("play-alone").click()`);
  await waitUntil(view, `document.getElementById("here").textContent !== ""`);

  return view;
}

test(
  "the sword is gray over a far dummy, bright when it gets near, and gone over a button",
  async () => {
    await using view = await openMatch("swordswoman");

    const arrow = await view.evaluate(CURSOR);
    const mouse = findDummyPixel(1280, 720);

    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", ...mouse });
    await waitUntil(view, `document.getElementById("game").dataset.aim === "far"`);

    const gray = await view.evaluate(CURSOR);

    // The mouse stays still. She walks, and the page keeps the cursor of the moment she gets near.
    await view.evaluate(`void (
      new MutationObserver(() => {
        const game = document.getElementById("game");

        if (game.dataset.aim === "near") {
          globalThis.nearCursor = ${CURSOR};
        }
      }).observe(document.getElementById("game"), { attributeFilter: ["data-aim"] }),
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA" }))
    )`);
    await waitUntil(view, `globalThis.nearCursor !== undefined`);
    await view.evaluate(`void window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyA" }))`);

    const bright = await view.evaluate("nearCursor");

    expect(new Set([arrow, gray, bright]).size).toBe(3);
    expect(bright).toMatch(/^url\(.+\) 1 1, crosshair$/);

    await view.cdp("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      ...(await middleOf(view, "open-map")),
    });
    await waitUntil(view, `document.getElementById("game").dataset.aim === "free"`);

    expect(await view.evaluate(CURSOR)).toBe(arrow);
  },
  TEST_MS,
);

test(
  "the archer of the ice aims with an arrow, and a skill that is not ready does not light up",
  async () => {
    await using archer = await openMatch("iceArcher");

    await archer.cdp("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      ...findDummyPixel(1280, 720),
    });

    // From the same place, a sword does not get there.
    await waitUntil(archer, `document.getElementById("game").dataset.aim === "near"`);

    const iceArrow = await archer.evaluate(
      `getComputedStyle(document.documentElement).getPropertyValue("--ice")`,
    );
    const cursor = String(await archer.evaluate(CURSOR));

    // The browser writes the quotes of an address only in one of them.
    expect(cursor.replaceAll('"', "")).toBe(`${String(iceArrow).replaceAll('"', "")}, crosshair`);

    // The strongest skill starts without power, and the dash starts ready.
    await waitUntil(
      archer,
      `document.getElementById("sky-sword").getAttribute("aria-disabled") === "true"`,
    );

    expect(await archer.evaluate(cursorOfButton("sky-sword"))).toMatch(/^url\(.+\) 1 1, default$/);
    expect(await archer.evaluate(cursorOfButton("dash"))).toMatch(/^url\(.+\) 1 1, pointer$/);
  },
  TEST_MS,
);

test(
  "the middle button chooses who is closest to the mouse, even far from it, and then lets go",
  async () => {
    await using view = await openMatch("swordswoman");

    const isChosen = `!document.getElementById("lock-mark").hidden`;
    const ground = { x: 640, y: 200 }; // where nobody is
    const pressMiddle = async (): Promise<void> => {
      const middle = { ...ground, button: "middle", clickCount: 1 };

      await view.cdp("Input.dispatchMouseEvent", { ...middle, type: "mousePressed", buttons: 4 });
      await view.cdp("Input.dispatchMouseEvent", { ...middle, type: "mouseReleased", buttons: 0 });
    };

    expect(await view.evaluate(isChosen)).toBe(false);

    await pressMiddle();
    await waitUntil(view, isChosen);
    await pressMiddle();
    await waitUntil(view, `!(${isChosen})`);
  },
  TEST_MS,
);
