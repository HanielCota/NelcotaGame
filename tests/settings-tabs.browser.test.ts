import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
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

const END = { code: "End", key: "End", windowsVirtualKeyCode: 35 };
const HOME = { code: "Home", key: "Home", windowsVirtualKeyCode: 36 };
const LEFT = { code: "ArrowLeft", key: "ArrowLeft", windowsVirtualKeyCode: 37 };
const RIGHT = { code: "ArrowRight", key: "ArrowRight", windowsVirtualKeyCode: 39 };
const TAB = { code: "Tab", key: "Tab", windowsVirtualKeyCode: 9 };

const IS_READY = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;

/** The tab that is chosen, the one that Tab reaches, and the only group on the screen. */
const SEEN = `({
  chosen: [...document.querySelectorAll('[role="tab"][aria-selected="true"]')].map((tab) => tab.innerText),
  reached: [...document.querySelectorAll('[role="tab"]')].filter((tab) => tab.tabIndex === 0).map((tab) => tab.id),
  groups: [...document.querySelectorAll('[role="tabpanel"]')]
    .filter((group) => group.checkVisibility()).map((group) => group.id),
  focus: document.activeElement.id,
})`;

function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

function seen(name: string, group: string): unknown {
  return {
    chosen: [name.toUpperCase()],
    reached: [`tab-${group}`],
    groups: [`settings-${group}`],
    focus: `tab-${group}`,
  };
}

async function press(view: Bun.WebView, key: Record<string, string | number>): Promise<void> {
  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

async function openSettings(name: string, width: number, height: number): Promise<Bun.WebView> {
  const view = await openAs({ pages, game }, { name, width, height, isReady: IS_READY });

  await view.evaluate(click("menu-button"));
  await view.evaluate(click("open-settings"));

  return view;
}

test(
  "every setting is in one group, with a name that tells what it is",
  async () => {
    await using view = await openSettings("Ana", 1280, 720);

    const groups =
      await view.evaluate(`[...document.querySelectorAll('[role="tabpanel"]')].map((group) => ({
      name: document.getElementById(group.getAttribute("aria-labelledby")).textContent.trim(),
      settings: [...group.querySelectorAll(":is(input, select)")].map(({ id }) => id),
    }))`);

    expect(groups).toEqual([
      {
        name: "Gráficos",
        settings: [
          "quality-light",
          "quality-medium",
          "quality-high",
          "setting-shadows",
          "setting-decoration",
          "setting-team-effects",
          "setting-sharpness",
          "setting-frame-limit",
        ],
      },
      { name: "Som", settings: ["setting-music", "setting-sound"] },
      {
        name: "Tela",
        settings: [
          "setting-fullscreen",
          "setting-hud-size",
          "setting-numbers",
          "setting-shake",
          "setting-cursor",
          "setting-fps",
          "setting-ping",
        ],
      },
    ]);
    expect(
      await view.evaluate(`document.querySelectorAll("#menu-settings :is(input, select)").length`),
    ).toBe(17);
  },
  TEST_MS,
);

test(
  "the keyboard goes from group to group and then into the settings",
  async () => {
    await using view = await openSettings("Bia", 740, 720);

    await view.evaluate(`document.getElementById("tab-graphics").focus()`);

    expect(await view.evaluate(SEEN)).toEqual(seen("Gráficos", "graphics"));

    await press(view, RIGHT);

    expect(await view.evaluate(SEEN)).toEqual(seen("Som", "sound"));

    await press(view, END);

    expect(await view.evaluate(SEEN)).toEqual(seen("Tela", "screen"));

    await press(view, RIGHT);

    expect(await view.evaluate(SEEN)).toEqual(seen("Gráficos", "graphics"));

    await press(view, LEFT);

    expect(await view.evaluate(SEEN)).toEqual(seen("Tela", "screen"));

    await press(view, HOME);
    await press(view, RIGHT);
    await press(view, TAB);

    expect(await view.evaluate("document.activeElement.id")).toBe("setting-music");
  },
  TEST_MS,
);

test(
  "a group opens from its top on a phone, keeps what was chosen and is still open in the next menu",
  async () => {
    await using view = await openSettings("Caio", 375, 667);
    const sheet = `document.getElementById("menu-pages")`;

    await view.evaluate(`${sheet}.scrollTop = 400`);
    await view.evaluate(click("tab-screen"));

    expect(await view.evaluate(`${sheet}.scrollTop`)).toBe(0);
    expect(
      await view.evaluate(`[...document.querySelectorAll('[role="tab"]')]
        .every((tab) => tab.getBoundingClientRect().height >= 44)`),
    ).toBe(true);

    await view.evaluate(click("setting-numbers"));
    await view.evaluate(click("tab-graphics"));
    await view.evaluate(click("tab-screen"));

    expect(await view.evaluate(`document.getElementById("setting-numbers").checked`)).toBe(false);

    await view.evaluate(click("menu-cross"));
    await view.evaluate(click("menu-button"));
    await view.evaluate(click("open-settings"));

    expect(
      await view.evaluate(`document.getElementById("settings-screen").checkVisibility()`),
    ).toBe(true);
  },
  TEST_MS,
);

test.each([
  [320, 568],
  [740, 360],
  [1280, 720],
])(
  "every group fits in a window of %d by %d, and the tabs stay in the same place",
  async (width, height) => {
    await using view = await openSettings("Duda", width, height);

    await view.evaluate(`document.getElementById("menu").getAnimations({ subtree: true })
      .forEach((animation) => animation.finish())`);

    const seen = await view.evaluate<{ problems: string[]; places: string[] }>(`(() => {
      const sheet = document.getElementById("menu-pages");
      const tabs = [...document.querySelectorAll('[role="tab"]')];
      const places = new Set();
      const problems = tabs.filter((tab) => {
        tab.click();

        const { left, right, top, bottom } = tab.getBoundingClientRect();
        const onTop = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);

        places.add(JSON.stringify(tabs.map((each) => each.getBoundingClientRect())));

        return sheet.scrollWidth > sheet.clientWidth || tab.scrollWidth > tab.clientWidth || onTop !== tab;
      });

      return { problems: problems.map(({ id }) => id), places: [...places] };
    })()`);

    expect(seen.problems).toEqual([]);
    expect(seen.places).toHaveLength(1);
  },
  TEST_MS,
);
