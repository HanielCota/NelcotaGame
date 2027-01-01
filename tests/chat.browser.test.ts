import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import type { TestPage } from "../apps/server/src/test-page";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { MAX_SPEECH } from "../packages/protocol/src/protocol";
import { openAs } from "./test-game";
import { openRoom, sendFriend } from "./test-room";
import { click, press, pressEnter, textOf, type } from "./test-view";

const TEST_MS = 90_000;
const LOST = 4000; // any code that is not of who chose to leave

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

const LINES = `[...document.querySelectorAll("#chat-log li")].map((line) => line.textContent).join("; ")`;
const TYPED = `document.getElementById("chat-text").value`;
const IS_OPEN = `document.activeElement.id === "chat-text" && document.getElementById("chat-form").hidden === false`;
const IS_CLOSED = `document.getElementById("chat-form").hidden && document.activeElement.id !== "chat-text"`;
const IS_PLAYING = `document.getElementById("lobby").hidden && !document.getElementById("hud").hidden`;
const CAN_PLAY = `document.getElementById("play").ariaDisabled === "false"`;

async function openGame(name: string): Promise<Bun.WebView> {
  return await openAs(
    { pages, game },
    {
      name,
      width: 480,
      height: 640,
      isReady: `${textOf("status")} === "" && ${CAN_PLAY}`,
    },
  );
}

async function pressC(view: Bun.WebView): Promise<void> {
  const key = { key: "c", code: "KeyC", windowsVirtualKeyCode: 67 };

  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", text: "c", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

/**
 * Sends the lines in a single go of the page. The room takes one more each two seconds, so with a
 * command for each line a slow computer would never reach the limit.
 */
function sayAtOnce(...lines: string[]): string {
  return `${JSON.stringify(lines)}.forEach((line) => {
    document.getElementById("chat-text").value = line;
    document.getElementById("chat-form").requestSubmit();
  })`;
}

/**
 * Loses the connection, tries to send what is in the field and empties the log, before the page has
 * the time to connect again. Answers what the person sees meanwhile.
 */
const SEND_WITHOUT_CONNECTION = `(() => {
  window.lostSocket = window.lastSocket;
  window.lastSocket.close(${LOST});
  document.getElementById("chat-form").requestSubmit();
  document.getElementById("chat-log").replaceChildren();

  return { isWarned: ${textOf("chat-note")}.startsWith("Sem conexão"), typed: ${TYPED} };
})()`;

/** Everybody is ready, and the person of the page starts. */
async function play(view: Bun.WebView, ...friends: TestPage[]): Promise<void> {
  await Promise.all(friends.map((friend) => friend.send({ kind: "ready", isReady: true })));
  await waitUntil(
    view,
    `document.querySelectorAll("#spots [data-set=true]").length === ${friends.length + 1} && ${CAN_PLAY}`,
  );
  await view.evaluate(click("play"));
  await waitUntil(view, IS_PLAYING);
}

test(
  "friends talk in the room and in the match, with the keyboard alone",
  async () => {
    await using view = await openGame("Ana");
    const invite = await openRoom(view);

    await using bia = await sendFriend(game, invite, "Bia");

    await bia.send({ kind: "say", text: "<b>Oi</b>" });
    await waitUntil(view, `${LINES} === "Bia: <b>Oi</b>"`);
    await pressC(view);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(TYPED)).toBe("");

    await type(view, "chat-text", "  Vamos  jogar? ");
    await pressEnter(view);
    await waitUntil(view, `${LINES} === "Bia: <b>Oi</b>; Ana: Vamos jogar?"`);

    expect(await view.evaluate(IS_OPEN)).toBe(true); // before the match, the talk goes on

    await pressEnter(view);

    expect(await view.evaluate(IS_CLOSED)).toBe(true);

    await play(view, bia);
    await pressC(view);
    await type(view, "chat-text", "Espera");
    await press(view, "Escape", 27);

    expect(await view.evaluate(IS_CLOSED)).toBe(true);
    expect(await view.evaluate(`document.getElementById("menu").open`)).toBe(false);

    await pressC(view);

    expect(await view.evaluate(TYPED)).toBe("Espera");

    await pressEnter(view);
    await bia.until("said", ({ line }) => line.text === "Espera");
    await waitUntil(view, `${LINES}.endsWith("Ana: Espera")`);

    expect(await view.evaluate(IS_CLOSED)).toBe(true); // the hands go back to the fight

    await view.evaluate(click("leave-match"));

    expect(await view.evaluate(`document.getElementById("chat").hidden`)).toBe(true);
    expect(await view.evaluate(LINES)).toBe("");
  },
  TEST_MS,
);

test(
  "what the room did not hear returns to the field, and the talk comes back with the connection",
  async () => {
    await using view = await openGame("Lia");

    await openRoom(view);
    await view.evaluate(click("room-chat-button"));

    await view.evaluate(sayAtOnce("1", "2", "3", "4", "5", "seis"));
    await waitUntil(view, `${textOf("chat-note")}.startsWith("Muitas mensagens")`);

    expect(await view.evaluate(TYPED)).toBe("seis");
    expect(await view.evaluate(LINES)).toBe("Lia: 1; Lia: 2; Lia: 3; Lia: 4; Lia: 5");

    expect(await view.evaluate(SEND_WITHOUT_CONNECTION)).toEqual({
      isWarned: true,
      typed: "seis",
    });

    await waitUntil(
      view,
      `window.lastSocket !== window.lostSocket && ${LINES}.startsWith("Lia: 1")`,
    );
  },
  TEST_MS,
);

test(
  "who plays alone has nobody to talk to, and no chat",
  async () => {
    await using view = await openGame("Eva");

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);
    await pressC(view);

    expect(await view.evaluate(`document.getElementById("chat").hidden`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("chat-button").hidden`)).toBe(true);
  },
  TEST_MS,
);

const SIZES = [
  [320, 640],
  [390, 844],
  [768, 1024],
  [740, 360],
  [1280, 720],
] as const;

/** What the lines and the button of the chat cover, and if the open chat leaves the window. */
const PROBLEMS = `(() => {
  const boxOf = (part) => part.getBoundingClientRect();
  const isSeen = (part) => boxOf(part).width > 0 && boxOf(part).height > 0;
  const covers = (one, other) =>
    one.left < other.right - 1 && one.right > other.left + 1 && one.top < other.bottom - 1 && one.bottom > other.top + 1;
  const mine = ["chat-log", "chat-button"].map((id) => document.getElementById(id));
  const others = [...document.querySelectorAll("#hero, #target, #goal > *, #first-steps, #menu-button, #map > *, #moves > *, #party li")]
    .filter((part) => isSeen(part) && !mine.includes(part));
  const over = mine.flatMap((part) =>
    others.filter((other) => covers(boxOf(part), boxOf(other))).map((other) => part.id + " over " + (other.id || other.className)),
  );

  document.getElementById("chat-button").click();

  const { left, right, top, bottom } = boxOf(document.getElementById("chat"));

  document.getElementById("chat-button").click();

  return { size: [innerWidth, innerHeight], seen: mine.every(isSeen), over, isOutside: left < 0 || top < 0 || right > innerWidth || bottom > innerHeight };
})()`;

test(
  "in every size, the chat of the match covers nothing and stays in the window",
  async () => {
    await using view = await openGame("Rita");
    const invite = await openRoom(view);

    await using wide = await sendFriend(game, invite, "WWWWWWWWWWWWWW");
    await using bia = await sendFriend(game, invite, "Bia");
    await using caio = await sendFriend(game, invite, "Caio");

    await play(view, wide, bia, caio);
    await waitUntil(view, `document.querySelectorAll("#party li").length === 3`);
    await bia.send({ kind: "say", text: "W".repeat(MAX_SPEECH) });
    await wide.send({ kind: "say", text: "Vamos? ".repeat(16).trim() });
    await waitUntil(view, `document.querySelectorAll("#chat-log li").length === 2`);

    for (const prepare of ["void 0", click("skip-steps")]) {
      // eslint-disable-next-line no-await-in-loop -- one thing after the other, in the same window
      await view.evaluate(prepare);

      for (const [width, height] of SIZES) {
        // eslint-disable-next-line no-await-in-loop -- the reason above
        await view.resize(width, height);

        // eslint-disable-next-line no-await-in-loop -- the reason above
        expect(await view.evaluate(PROBLEMS)).toEqual({
          size: [width, height],
          seen: true,
          over: [],
          isOutside: false,
        });
      }
    }
  },
  TEST_MS,
);
