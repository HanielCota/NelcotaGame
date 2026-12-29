import { afterAll, expect, test } from "bun:test";

import page from "../apps/web/src/app/index.html";
import { SIGNED_IN } from "../apps/web/src/app/room/test-account";
import { openPage, waitUntil } from "../apps/web/src/app/test-page";
import type { Quality } from "../apps/web/src/hud/menu/settings";

const TEST_MS = 90_000; // more than a page may take to open, so the test says what was missing

/** Small, because without a graphics card each picture takes long. */
const WIDTH = 480;
const HEIGHT = 270;

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});

afterAll(async () => {
  await server.stop(true);
});

const ESCAPE = { code: "Escape", key: "Escape", windowsVirtualKeyCode: 27 };
const DASH = { code: "KeyQ", key: "q" };
const SPACE = { code: "Space", key: " ", text: " ", windowsVirtualKeyCode: 32 };

const IS_OPEN = `document.getElementById("menu").open`;
const TITLE = `document.getElementById("menu-title").textContent`;
const FOCUS = "document.activeElement.id";
const DASH_SHARE = `Number(document.getElementById("dash").style.getPropertyValue("--share"))`;
const PIXELS_PER_PIXEL = `(() => {
  const canvas = document.querySelector("#game canvas");

  return canvas.width / canvas.clientWidth;
})()`;

function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

async function press(view: Bun.WebView, key: Record<string, string | number>): Promise<void> {
  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

/** Lets the page draw some pictures, so what should not change had time to. */
async function drawPictures(view: Bun.WebView): Promise<void> {
  await view.evaluate(`new Promise((done) => {
    let left = 5;
    const count = () => (left-- === 0 ? done(true) : requestAnimationFrame(count));

    count();
  })`);
}

async function openLobby(
  width: number,
  height: number,
  quality: Quality = "light",
): Promise<Bun.WebView> {
  const isReady = `!document.getElementById("lobby").hidden`;

  return await openPage(server.url.href, { width, height, quality, script: SIGNED_IN, isReady });
}

async function openGame(quality: Quality = "light"): Promise<Bun.WebView> {
  const view = await openLobby(WIDTH, HEIGHT, quality);

  await view.evaluate(click("play"));
  await waitUntil(view, `document.getElementById("here").textContent !== ""`);

  return view;
}

test(
  "Esc stops the match of who plays alone, and Esc again lets it go on",
  async () => {
    await using view = await openGame();

    await press(view, DASH);
    await waitUntil(view, `${DASH_SHARE} > 0 && ${DASH_SHARE} < 1`);
    await press(view, ESCAPE);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(TITLE)).toBe("Pausa");
    expect(await view.evaluate(FOCUS)).toBe("menu-close");

    const share = await view.evaluate(DASH_SHARE);

    await drawPictures(view);

    expect(await view.evaluate(DASH_SHARE)).toBe(share);

    await press(view, ESCAPE);

    expect(await view.evaluate(IS_OPEN)).toBe(false);

    await waitUntil(view, `${DASH_SHARE} === 1`);
  },
  TEST_MS,
);

test(
  "Esc leaves one page at a time, and closes only the list of places when it is open",
  async () => {
    await using view = await openGame();

    await view.evaluate(`document.querySelector("[popovertarget=places]").click()`);
    await press(view, ESCAPE);

    expect(await view.evaluate(`document.querySelector(":popover-open")`)).toBeNull();
    expect(await view.evaluate(IS_OPEN)).toBe(false);

    await press(view, ESCAPE);
    await view.click("#open-controls"); // a true click, without which the browser lets Esc close it all

    expect(await view.evaluate(TITLE)).toBe("Controles");

    await press(view, ESCAPE);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(FOCUS)).toBe("open-controls");
  },
  TEST_MS,
);

test(
  "the settings count at once, work with the keyboard and are still there after a reload",
  async () => {
    await using view = await openGame("high");

    expect(await view.evaluate(PIXELS_PER_PIXEL)).toBeCloseTo(1.5, 1);

    await press(view, ESCAPE);
    await view.evaluate(click("open-settings"));
    await view.evaluate(`document.getElementById("setting-numbers").focus()`);
    await press(view, SPACE);

    expect(await view.evaluate(`document.getElementById("setting-numbers").checked`)).toBe(false);

    await view.evaluate(click("quality-light"));
    await waitUntil(view, `${PIXELS_PER_PIXEL} === 1`);
    await view.navigate(server.url.href);
    await waitUntil(view, `!document.getElementById("lobby").hidden`);

    expect(await view.evaluate(PIXELS_PER_PIXEL)).toBe(1);
    expect(await view.evaluate(`document.getElementById("quality-light").checked`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("setting-numbers").checked`)).toBe(false);
    expect(await view.evaluate(`document.getElementById("setting-shake").checked`)).toBe(true);
  },
  TEST_MS,
);

test(
  "the menu leaves the match, and before a match there is nothing to leave",
  async () => {
    await using view = await openGame();
    const canLeave = `!document.getElementById("menu-leave-line").hidden`;

    await view.evaluate(click("menu-button"));

    expect(await view.evaluate(canLeave)).toBe(true);

    await view.evaluate(click("menu-leave"));

    expect(await view.evaluate(IS_OPEN)).toBe(false);
    expect(await view.evaluate(`document.getElementById("lobby").hidden`)).toBe(false);
    expect(await view.evaluate(FOCUS)).toBe("play");

    await press(view, ESCAPE);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(canLeave)).toBe(false);
  },
  TEST_MS,
);

test.each([
  [320, 568],
  [740, 360],
  [1280, 720],
])(
  "every page of the menu fits in a window of %d by %d",
  async (width, height) => {
    await using view = await openLobby(width, height);

    await view.evaluate(click("menu-button"));
    await view.evaluate(`document.getElementById("menu").getAnimations({ subtree: true })
      .forEach((animation) => animation.finish())`);

    const problems = await view.evaluate(`["settings", "controls"].flatMap((name) => {
      const box = document.getElementById("menu");
      const sheet = box.querySelector(".sheet");
      const isOutside = () => {
        const { left, right, top, bottom } = box.getBoundingClientRect();

        return left < 0 || right > innerWidth || top < 0 || bottom > innerHeight ||
          sheet.scrollWidth > sheet.clientWidth;
      };
      const home = isOutside() ? ["home"] : [];

      document.getElementById("open-" + name).click();

      const page = isOutside() ? [name] : [];

      document.getElementById("menu-back").click();

      return [...home, ...page];
    })`);

    expect(problems).toEqual([]);
  },
  TEST_MS,
);
