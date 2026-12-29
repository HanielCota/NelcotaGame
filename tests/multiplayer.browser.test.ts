import { afterAll, expect, test } from "bun:test";

import { startServer } from "../apps/server/src/server";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/wait-until";

const TEST_MS = 90_000;

const LOST = 4000; // any code that is not of who chose to leave

const pages = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});
const game = startServer({ hostname: "127.0.0.1", port: 0 });

afterAll(async () => {
  await Promise.all([pages.stop(true), game.stop()]);
});

/** The page always looks for the same port, which may be busy in the machine of the tests. */
const FIND_GAME = `(() => {
  const Real = window.WebSocket;

  window.WebSocket = class extends Real {
    constructor(address) {
      const url = new URL(address);

      url.port = "${game.url.port}";
      super(url);
      window.lastSocket = this;
    }
  };
})()`;

const FRIENDS = `document.getElementById("friends-button").textContent`;
const NAME = `document.getElementById("hero-name").textContent`;
const TAGS = `[...document.querySelectorAll("#name-tags .title")].map((name) => name.textContent).join()`;
const TEXT = `document.getElementById("friends-text").textContent`;
const STATUS = `document.getElementById("status").textContent`;
const HERE = `document.getElementById("here").textContent`;
const FOCUS = `document.activeElement.id`;
const IS_WINDOW_OPEN = `document.getElementById("friends").matches(":popover-open")`;

async function openGame(address = pages.url.href): Promise<Bun.WebView> {
  const view = new Bun.WebView({ backend: { type: "chrome", url: false } });

  await view.navigate("about:blank");
  await view.resize(480, 640);
  await view.cdp("Page.enable");
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: FIND_GAME });
  await view.navigate(address);
  await waitUntil(view, `${STATUS} === ""`);

  return view;
}

function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

async function openRoom(view: Bun.WebView): Promise<string> {
  await view.evaluate(click("open-room"));
  await waitUntil(view, `${FRIENDS} === "Amigos 1/4"`);

  return String(await view.evaluate(`document.getElementById("invite-address").value`));
}

async function pressEnter(view: Bun.WebView): Promise<void> {
  const key = { code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 };

  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", text: "\r", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

test(
  "a friend enters by the invite, both see each other, and who leaves goes on alone",
  async () => {
    await using host = await openGame();
    const invite = await openRoom(host);

    await using friend = await openGame(invite);

    await waitUntil(host, `${TAGS} === "Espadachim 2"`);
    await waitUntil(friend, `${TAGS} === "Espadachim 1"`);

    expect(await host.evaluate(FRIENDS)).toBe("Amigos 2/4");
    expect(await friend.evaluate(NAME)).toBe("Espadachim 2");

    await friend.evaluate(`document.querySelector('#places a[href="#lagoa"]').click()`);
    await waitUntil(friend, `${HERE} === "Lagoa"`);

    expect(await host.evaluate(HERE)).toBe("Rancho");

    await friend.evaluate(click("leave-room"));
    await waitUntil(host, `${FRIENDS} === "Amigos 1/4" && ${TAGS} === ""`);
    await waitUntil(friend, `${NAME} === "Espadachim" && ${TAGS} === ""`);

    expect(await friend.evaluate("location.search")).toBe("");
    expect(await friend.evaluate(HERE)).toBe("Lagoa");
  },
  TEST_MS,
);

test(
  "who loses the connection is told so, and comes back to the same place of the room",
  async () => {
    await using view = await openGame();

    await openRoom(view);
    await view.evaluate(`void (
      window.said = [],
      new MutationObserver(() => window.said.push(${STATUS}))
        .observe(document.getElementById("status"), { childList: true, characterData: true, subtree: true }),
      window.lostSocket = window.lastSocket,
      window.lastSocket.close(${LOST})
    )`);
    await waitUntil(view, `window.lastSocket !== window.lostSocket && ${FRIENDS} === "Amigos 1/4"`);

    expect(await view.evaluate(`window.said[0]`)).toBe("A conexão caiu. Voltando para a sala…");
    expect(await view.evaluate(STATUS)).toBe("");
    expect(await view.evaluate(NAME)).toBe("Espadachim 1");
  },
  TEST_MS,
);

test.each([
  ["ABCDEFGH", "Esta sala não existe mais."],
  ["nada", "Este convite não está completo."],
])(
  "an invite to %s tells what is wrong, and the game goes on alone",
  async (room, problem) => {
    await using view = await openGame(`${pages.url.href}?sala=${room}`);

    await waitUntil(view, IS_WINDOW_OPEN);

    expect(await view.evaluate(TEXT)).toStartWith(problem);
    expect(await view.evaluate(FRIENDS)).toBe("Amigos");
    expect(await view.evaluate("location.search")).toBe("");
  },
  TEST_MS,
);

test(
  "the window works with the keyboard alone, and the focus is never lost",
  async () => {
    await using view = await openGame();

    await view.evaluate(`document.getElementById("friends-button").focus({ focusVisible: true })`);
    await pressEnter(view);

    expect(await view.evaluate(IS_WINDOW_OPEN)).toBe(true);

    await view.evaluate(`document.getElementById("open-room").focus({ focusVisible: true })`);
    await pressEnter(view);
    await waitUntil(view, `${FOCUS} === "copy-invite"`);
    await view.evaluate(`document.getElementById("leave-room").focus({ focusVisible: true })`);
    await pressEnter(view);

    expect(await view.evaluate(FOCUS)).toBe("open-room");
  },
  TEST_MS,
);

test.each([
  [320, 640],
  [740, 360],
  [1280, 720],
])(
  "the window of the room fits in %d by %d and does not cover its own button",
  async (width, height) => {
    await using view = await openGame();

    await view.resize(width, height);
    await view.evaluate(click("friends-button"));
    await openRoom(view);

    const problems = await view.evaluate(`(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const [panel, button, leave] = ["friends", "friends-button", "leave-room"].map(box);

      return {
        isOutside: panel.left < 0 || panel.right > innerWidth || panel.bottom > innerHeight,
        isCovering: panel.left < button.right && panel.right > button.left &&
          panel.top < button.bottom && panel.bottom > button.top,
        isCut: leave.bottom > panel.bottom,
      };
    })()`);

    expect(problems).toEqual({ isOutside: false, isCovering: false, isCut: false });
  },
  TEST_MS,
);
