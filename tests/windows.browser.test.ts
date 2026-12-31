import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { openAs } from "./test-game";

/* What every window of the game owes to who has no mouse, small eyes or a small phone. */

const TEST_MS = 90_000;
const SHIFT = 8;

const SIZES = [
  [320, 568],
  [740, 360],
  [1280, 720],
] as const;

/** The windows with a way out: the button that opens each one, and how many stops Tab makes in it. */
const WINDOWS = {
  menu: { opener: "menu-button", stops: 10 },
  account: { opener: "account-button", stops: 8 },
  contacts: { opener: "contacts-button", stops: 4 },
  places: { opener: "open-places", stops: 7 },
  friends: { opener: "friends-button", stops: 2 },
  "world-map": { opener: "open-map", stops: 1 },
} as const;

/**
 * Each key waits for a picture of the scene, which takes long without a graphics card. Nothing here
 * looks at the scene, so the test can hold it still, and let it go on when the match has to start.
 */
const HOLD_SCENE = `(() => {
  const ask = window.requestAnimationFrame.bind(window);
  const held = [];
  let isHeld = false;

  window.requestAnimationFrame = (draw) => (isHeld ? held.push(draw) : ask(draw));
  window.holdScene = (wantsStill) => {
    isHeld = wantsStill;

    if (!isHeld) {
      held.splice(0).forEach((draw) => ask(draw));
    }
  };
})()`;

type WindowName = keyof typeof WINDOWS;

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

async function openLobby(width: number, height: number): Promise<Bun.WebView> {
  const isReady = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;
  const view = await openAs(
    { pages, game },
    { name: "Ana", width, height, script: HOLD_SCENE, isReady },
  );

  await view.evaluate("holdScene(true)");

  return view;
}

async function press(view: Bun.WebView, key: "Tab" | "Enter", modifiers = 0): Promise<void> {
  const details =
    key === "Tab"
      ? { key, code: key, windowsVirtualKeyCode: 9, modifiers }
      : { key, code: key, windowsVirtualKeyCode: 13, text: "\r" };

  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...details });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...details });
}

/** As who only has a keyboard does, and without waiting for the window to appear softly. */
async function openWindow(view: Bun.WebView, name: WindowName): Promise<void> {
  await view.evaluate(`document.getElementById("${WINDOWS[name].opener}").focus()`);
  await press(view, "Enter");
  await waitUntil(view, isOpen(name));
  await view.evaluate(`document.getAnimations()
    .filter((animation) => animation.effect.getTiming().iterations !== Infinity)
    .forEach((animation) => animation.finish())`);
}

function isOpen(name: WindowName): string {
  return `document.getElementById("${name}").matches(":is([open], :popover-open)")`;
}

/** What is wrong with the button that closes a window. */
function checkClose(name: WindowName): string {
  return `(() => {
    const box = document.getElementById("${name}").getBoundingClientRect();
    const closes = document.querySelectorAll("#${name} .close");
    const [close] = closes;

    if (closes.length !== 1) {
      return ["there are " + closes.length];
    }

    const { left, right, top, bottom, width, height } = close.getBoundingClientRect();
    const seen = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);

    return Object.entries({
      small: width < 44 || height < 44,
      nameless: !close.ariaLabel.startsWith("Fechar"),
      covered: !close.contains(seen),
      "out of the window": left < 0 || right > innerWidth || top < 0 || bottom > innerHeight,
      "far from the corner": box.right - right > 32 || top - box.top > 32,
    }).filter(([, isWrong]) => isWrong).map(([problem]) => problem);
  })()`;
}

/** What is wrong with what has the focus, when it is in the window. */
function checkFocus(name: WindowName): string {
  return `(() => {
    const part = document.activeElement;
    const box = document.getElementById("${name}");

    if (part === box || !box.contains(part)) {
      return [];
    }

    // The whole card of a choice is pressed, and it shows the focus of its button.
    const card = part.closest(".choices label") ?? part;
    const { left, right, top, bottom } = card.getBoundingClientRect();
    const seen = document.elementFromPoint((left + right) / 2, (top + Math.min(bottom, innerHeight)) / 2);
    const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(card);
    const brightness = (color) => {
      const brush = new OffscreenCanvas(1, 1).getContext("2d");

      brush.fillStyle = color;
      brush.fillRect(0, 0, 1, 1);

      const [red, green, blue] = [...brush.getImageData(0, 0, 1, 1).data]
        .map((value) => value / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));

      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const navy = brightness(getComputedStyle(box).getPropertyValue("--navy"));
    // The place of now is light, so its ring is a dark one, inside of it.
    const around = part.matches("#places [aria-current]") ? brightness(getComputedStyle(part).backgroundColor) : navy;
    const [light, dark] = [brightness(outlineColor), around].toSorted((one, other) => other - one);
    const name = part.id || part.ariaLabel || part.dataset.page || part.textContent.trim();

    return Object.entries({
      "has no ring": outlineStyle === "none" || Number.parseFloat(outlineWidth) < 2,
      "has a ring that nobody sees": (light + 0.05) / (dark + 0.05) < 3,
      "is covered": !card.contains(seen),
    }).filter(([, isWrong]) => isWrong).map(([problem]) => name + " " + problem);
  })()`;
}

async function walk(view: Bun.WebView, name: WindowName, modifiers: number): Promise<unknown[]> {
  const problems: unknown[] = [];

  for (let stop = 0; stop <= WINDOWS[name].stops; stop += 1) {
    // eslint-disable-next-line no-await-in-loop -- each key waits for the one before
    await press(view, "Tab", modifiers);

    // eslint-disable-next-line no-await-in-loop -- the reason above
    problems.push(await view.evaluate(checkFocus(name)));
  }

  return problems.flat();
}

/** Opens a window, walks through it in both ways, and leaves by its cross. */
async function visit(view: Bun.WebView, name: WindowName): Promise<unknown> {
  await openWindow(view, name);

  const close = await view.evaluate(checkClose(name));
  const focus = [await walk(view, name, 0), await walk(view, name, SHIFT)].flat();

  await view.evaluate(`document.querySelector("#${name} .close").focus()`);
  await press(view, "Enter");

  const isStillOpen = await view.evaluate(isOpen(name));
  const back = await view.evaluate("document.activeElement.id");

  return { name, close, focus, isStillOpen, back };
}

function perfect(name: WindowName): unknown {
  return { name, close: [], focus: [], isStillOpen: false, back: WINDOWS[name].opener };
}

/** What a screen reader calls each choice of the settings, in the order of the alphabet. */
async function readChoices(view: Bun.WebView): Promise<unknown[]> {
  const { nodes } = await view.cdp<{
    nodes: { role?: { value: string }; name?: { value: string } }[];
  }>("Accessibility.getFullAXTree");

  return nodes
    .filter(({ role }) => ["radio", "switch"].includes(role?.value ?? ""))
    .map(({ name }) => name?.value ?? "")
    .toSorted((one, other) => one.localeCompare(other, "pt-BR"));
}

test.each(SIZES)(
  "in a window of %d by %d, everything that opens has a cross and shows the focus",
  async (width, height) => {
    await using view = await openLobby(width, height);

    expect(await visit(view, "account")).toEqual(perfect("account"));
    expect(await visit(view, "contacts")).toEqual(perfect("contacts"));

    await view.evaluate("holdScene(false)");
    await view.evaluate(`document.getElementById("play-alone").click()`);
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);
    await view.evaluate("holdScene(true)");

    expect(await visit(view, "places")).toEqual(perfect("places"));
    expect(await visit(view, "friends")).toEqual(perfect("friends"));
    expect(await visit(view, "world-map")).toEqual(perfect("world-map"));
    expect(await visit(view, "menu")).toEqual(perfect("menu"));
  },
  TEST_MS,
);

test(
  "the controls scroll with the keyboard, and each setting says its name once",
  async () => {
    await using view = await openLobby(740, 360);

    await openWindow(view, "menu");
    await view.evaluate(`document.getElementById("open-controls").click()`);

    const pages = `document.getElementById("menu-pages")`;

    await view.evaluate(`${pages}.focus()`);

    expect(await view.evaluate("document.activeElement.id")).toBe("menu-pages");
    expect(await view.evaluate(`${pages}.getAttribute("tabindex")`)).toBe("0"); // Chrome alone does not need it
    expect(await view.evaluate(`${pages}.scrollHeight > ${pages}.clientHeight`)).toBe(true);

    await view.evaluate(`document.getElementById("open-settings").click()`);

    expect(await readChoices(view)).toEqual([
      "Alta",
      "Cursor grande",
      "Leve",
      "Média",
      "Mostrar FPS",
      "Mostrar ping",
      "Números de dano",
      "Tela cheia",
      "Tremor da câmera",
    ]);
  },
  TEST_MS,
);
