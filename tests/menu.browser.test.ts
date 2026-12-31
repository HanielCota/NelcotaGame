import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import type { Quality } from "../apps/web/src/hud/menu/settings";
import { openAs } from "./test-game";

const TEST_MS = 90_000; // more than a page may take to open, so the test says what was missing

/** Small, because without a graphics card each picture takes long. */
const WIDTH = 480;
const HEIGHT = 270;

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

const END = { code: "End", key: "End", windowsVirtualKeyCode: 35 };
const ESCAPE = { code: "Escape", key: "Escape", windowsVirtualKeyCode: 27 };
const DASH = { code: "KeyQ", key: "q" };
const HOME = { code: "Home", key: "Home", windowsVirtualKeyCode: 36 };
const SPACE = { code: "Space", key: " ", text: " ", windowsVirtualKeyCode: 32 };

const IS_OPEN = `document.getElementById("menu").open`;
const TITLE = `document.getElementById("menu-title").textContent`;
const FOCUS = "document.activeElement.id";
const DASH_SHARE = `Number(document.getElementById("dash").style.getPropertyValue("--share"))`;
const PIXELS_PER_PIXEL = `(() => {
  const canvas = document.querySelector("#game canvas");

  return canvas.width / canvas.clientWidth;
})()`;

/** How wide the browser finds the drawing of the cursor, in pixels. */
const CURSOR_WIDTH = `(async () => {
  const image = new Image();

  image.src = getComputedStyle(document.getElementById("game")).cursor.split('"')[1];
  await image.decode();

  return image.naturalWidth;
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

const IS_READY = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;

async function openLobby(width: number, height: number): Promise<Bun.WebView> {
  return await openAs({ pages, game }, { name: "Ana", width, height, isReady: IS_READY });
}

async function openGame(name = "Ana", quality: Quality = "light"): Promise<Bun.WebView> {
  const view = await openAs(
    { pages, game },
    { name, quality, width: WIDTH, height: HEIGHT, isReady: IS_READY },
  );

  await view.evaluate(click("play-alone"));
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
  "Esc leaves one page at a time, and closes only the window of the friends when it is open",
  async () => {
    await using view = await openGame();

    await view.evaluate(click("friends-button"));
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
    await using view = await openGame("Bia", "high");

    expect(await view.evaluate(PIXELS_PER_PIXEL)).toBeCloseTo(1.5, 1);

    await press(view, ESCAPE);
    await view.evaluate(click("open-settings"));
    await view.evaluate(click("tab-screen"));
    await view.evaluate(`document.getElementById("setting-numbers").focus()`);
    await press(view, SPACE);

    expect(await view.evaluate(`document.getElementById("setting-numbers").checked`)).toBe(false);

    expect(await view.evaluate(CURSOR_WIDTH)).toBe(32);

    await view.evaluate(click("setting-cursor"));

    expect(await view.evaluate(CURSOR_WIDTH)).toBe(48);

    await view.evaluate(click("quality-light"));
    await waitUntil(view, `${PIXELS_PER_PIXEL} === 1`);
    await view.navigate(pages.url.href);
    // The profile arrives after the first picture, and the next one has its quality.
    await waitUntil(view, `${IS_READY} && ${PIXELS_PER_PIXEL} === 1`);

    expect(await view.evaluate(`document.getElementById("quality-light").checked`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("setting-numbers").checked`)).toBe(false);
    expect(await view.evaluate(`document.getElementById("setting-shake").checked`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("setting-cursor").checked`)).toBe(true);
    expect(await view.evaluate(CURSOR_WIDTH)).toBe(48);
    expect(await view.evaluate("localStorage.length + sessionStorage.length")).toBe(0);
  },
  TEST_MS,
);

/** What makes the game lighter, as the page shows it. */
const LIGHTER = `[
  ...["team-effects", "shadows", "decoration"].map((id) => document.getElementById("setting-" + id).checked),
  document.getElementById("setting-sharpness-value").innerText,
  document.getElementById("setting-frame-limit").value,
]`;

test(
  "each part of the picture can be turned off, and stays so after a reload",
  async () => {
    await using view = await openGame("Eva", "medium");

    await press(view, ESCAPE);
    await view.evaluate(click("open-settings"));

    expect(await view.evaluate(LIGHTER)).toEqual([true, true, true, "100%", "0"]);

    await view.evaluate(click("setting-team-effects"));
    await view.evaluate(click("setting-decoration"));
    await view.evaluate(click("quality-light"));

    expect(await view.evaluate(LIGHTER)).toEqual([false, false, false, "100%", "0"]);

    await view.evaluate(`document.getElementById("setting-sharpness").focus()`);
    await press(view, HOME);
    await waitUntil(view, `${PIXELS_PER_PIXEL} === 0.5`);
    await view.evaluate(`document.getElementById("setting-frame-limit").focus()`);
    await press(view, END);

    const chosen = [false, false, false, "50%", "30"];

    expect(await view.evaluate(LIGHTER)).toEqual(chosen);

    await view.reload();
    await waitUntil(view, `${IS_READY} && ${PIXELS_PER_PIXEL} === 0.5`);

    expect(await view.evaluate(LIGHTER)).toEqual(chosen);
  },
  TEST_MS,
);

test(
  "the HUD gets smaller while the slider moves, and has the same size after a reload",
  async () => {
    await using view = await openGame("Duda");
    const widthOf = (id: string): string =>
      `document.getElementById("${id}").getBoundingClientRect().width`;
    const before = Number(await view.evaluate(widthOf("map")));

    await press(view, ESCAPE);
    await view.evaluate(click("open-settings"));
    await view.evaluate(click("tab-screen"));
    await view.evaluate(`document.getElementById("setting-hud-size").focus()`);
    await press(view, HOME);

    expect(await view.evaluate(`document.getElementById("setting-hud-size-value").innerText`)).toBe(
      "60%",
    );
    expect(await view.evaluate(widthOf("map"))).toBeCloseTo(before * 0.6, 0);

    // What stands over somebody of the world still counts true pixels.
    expect(await view.evaluate(`${widthOf("foe-bars")} === innerWidth`)).toBe(true);

    await view.reload();
    await waitUntil(view, IS_READY);
    await view.evaluate(click("play-alone"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);

    expect(await view.evaluate(widthOf("map"))).toBeCloseTo(before * 0.6, 0);
  },
  TEST_MS,
);

test(
  "every choice is kept when the page closes right after them",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Caio", width: WIDTH, height: HEIGHT, isReady: IS_READY },
    );
    const isChecked = (id: string): string => `document.getElementById("${id}").checked`;

    // The page itself clicks, while it leaves. A question on its way during a reload fails or gets no
    // answer, and onNavigated comes before the new page has anything. Only reload() waits for it all.
    await view.evaluate(`void addEventListener("beforeunload", () => {
      ${click("setting-numbers")};
      ${click("setting-shake")};
      ${click("setting-cursor")};
    })`);
    await view.reload();
    await waitUntil(view, IS_READY);

    expect(await view.evaluate(isChecked("setting-numbers"))).toBe(false);
    expect(await view.evaluate(isChecked("setting-shake"))).toBe(false);
    expect(await view.evaluate(isChecked("setting-cursor"))).toBe(true);
  },
  TEST_MS,
);

test(
  "the menu leaves the match, and before a match there is nothing to leave",
  async () => {
    await using view = await openGame();
    const canLeave = `!document.getElementById("menu-leave").hidden`;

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

    const problems = await view.evaluate(`["settings", "controls", "updates"].flatMap((name) => {
      const box = document.getElementById("menu");
      const sheet = box.querySelector(".sheet");
      const title = document.getElementById("menu-title");
      const cross = document.getElementById("menu-cross");
      const isOutside = () => {
        const { left, right, top, bottom } = box.getBoundingClientRect();
        const corner = cross.getBoundingClientRect();
        const middle = [(corner.left + corner.right) / 2, (corner.top + corner.bottom) / 2];
        const words = new Range();

        words.selectNodeContents(title);

        return left < 0 || right > innerWidth || top < 0 || bottom > innerHeight ||
          sheet.scrollWidth > sheet.clientWidth || words.getBoundingClientRect().right > corner.left ||
          !cross.contains(document.elementFromPoint(...middle));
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

/** The parts of the menu that are on the screen, and the page that the list points to. */
const SEEN = `({
  parts: ["menu-back", "menu-home", "menu-settings", "menu-controls", "menu-install", "menu-updates"]
    .filter((id) => document.getElementById(id).checkVisibility()),
  current: document.querySelector("#menu [aria-current]")?.id ?? null,
})`;

test(
  "a wide window shows a page beside the list, and a narrow one shows one of them",
  async () => {
    await using view = await openLobby(1280, 720);

    await view.evaluate(click("menu-button"));

    expect(await view.evaluate(SEEN)).toEqual({
      parts: ["menu-home", "menu-settings"],
      current: "open-settings",
    });

    await view.evaluate(click("open-controls"));

    expect(await view.evaluate(SEEN)).toEqual({
      parts: ["menu-home", "menu-controls"],
      current: "open-controls",
    });

    await view.resize(390, 844);
    await waitUntil(view, `!document.getElementById("menu-back").hidden`);

    expect(await view.evaluate(SEEN)).toEqual({
      parts: ["menu-back", "menu-controls"],
      current: "open-controls",
    });

    await view.evaluate(click("menu-back"));

    expect(await view.evaluate(SEEN)).toEqual({ parts: ["menu-home"], current: null });
    expect(await view.evaluate(FOCUS)).toBe("open-controls");
  },
  TEST_MS,
);

test(
  "the updates are the last page of the list, with the newest day first, and scroll with the keyboard",
  async () => {
    await using view = await openLobby(740, 360);

    await view.evaluate(click("menu-button"));

    expect(
      await view.evaluate(`[...document.querySelectorAll("#menu-home .row")]
        .filter((row) => row.checkVisibility()).at(-1).innerText`),
    ).toBe("Atualizações");

    await view.evaluate(click("open-updates"));

    expect(await view.evaluate(SEEN)).toEqual({
      parts: ["menu-home", "menu-updates"],
      current: "open-updates",
    });

    const days = await view.evaluate<string[]>(
      `[...document.querySelectorAll("#menu-updates time")].map(({ dateTime }) => dateTime)`,
    );

    expect(days.length).toBeGreaterThan(0);
    expect(days).toEqual(days.toSorted().toReversed());

    const pages = `document.getElementById("menu-pages")`;

    await view.evaluate(`${pages}.focus()`);
    await press(view, END);
    await waitUntil(view, `${pages}.scrollTop > 0`);

    expect(await view.evaluate(FOCUS)).toBe("menu-pages");
    expect(await view.evaluate(`${pages}.getAttribute("aria-labelledby")`)).toBe("updates-title");
  },
  TEST_MS,
);

test(
  "a press outside of the menu closes it, and one inside does not",
  async () => {
    await using view = await openLobby(1280, 720);

    await view.click("#menu-button");
    await view.click("#menu-title");

    expect(await view.evaluate(IS_OPEN)).toBe(true);

    await view.click(20, 360);

    expect(await view.evaluate(IS_OPEN)).toBe(false);
  },
  TEST_MS,
);
