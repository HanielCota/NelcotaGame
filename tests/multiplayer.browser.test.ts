import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import { TestPage } from "../apps/server/src/test-page";
import page from "../apps/web/src/app/index.html";
import { openPage, waitUntil } from "../apps/web/src/app/test-page";
import { cookieOf, findGame, setCookie } from "./test-game";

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

const FRIENDS = `document.getElementById("friends-count").textContent`;
const NAME = `document.getElementById("hero-name").textContent`;
const TAGS = `[...document.querySelectorAll("#name-tags .title")].map((name) => name.textContent).join()`;
const TEXT = `document.getElementById("lobby-text").textContent`;
const PLATES = `[...document.querySelectorAll("#spots .plate:not([hidden])")].map((plate) => plate.innerText.replace(/\\s+/g, " ").trim()).join("; ")`;
const PLAY = `document.getElementById("play").textContent`;
const CAN_PLAY = `document.getElementById("play").ariaDisabled === "false"`;
const IS_GATHERING = `!document.getElementById("lobby").hidden && document.getElementById("hud").hidden`;
const IS_PLAYING = `document.getElementById("lobby").hidden && !document.getElementById("hud").hidden`;
const STATUS = `document.getElementById("status").textContent`;
const HERE = `document.getElementById("here").textContent`;
const FOCUS = `document.activeElement.id`;
const INVITE = `document.querySelector("#spots .invite:not([hidden])")`;

async function openGame(address = pages.url.href, name = "Ana"): Promise<Bun.WebView> {
  const cookie = await cookieOf(game, name);

  return await openPage(address, {
    width: 480,
    height: 640,
    script: findGame(game),
    async prepare(view) {
      await setCookie(view, pages.url, cookie);
    },
    isReady: `${STATUS} === "" && ${IS_GATHERING}`,
  });
}

function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

async function openRoom(view: Bun.WebView): Promise<string> {
  await view.evaluate(`${INVITE}.click()`);
  await view.evaluate(click("contacts-copy"));
  await waitUntil(view, `!document.getElementById("lobby-invite").hidden`);

  return String(await view.evaluate(`document.getElementById("lobby-address").value`));
}

/** A friend without the picture of the game, because each picture takes long here. */
async function sendFriend(invite: string, name = "Bia"): Promise<TestPage> {
  const friend = new TestPage(game.url, { cookie: await cookieOf(game, name) });
  const room = new URL(invite).searchParams.get("sala");

  await friend.send({
    kind: "join",
    room,
    ticket: null,
    place: "ranch",
    hero: "swordswoman",
    isAlone: false,
  });
  await friend.next("welcome");

  return friend;
}

async function pressEnter(view: Bun.WebView, target: string): Promise<void> {
  const key = { code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 };

  await view.evaluate(`${target}.focus({ focusVisible: true })`);
  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", text: "\r", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

/** Cuts the connection, and keeps every text of one part of the page until it comes back. */
async function loseConnection(view: Bun.WebView, part: string): Promise<unknown> {
  await view.evaluate(`void (
    window.said = [],
    new MutationObserver(() => window.said.push(document.getElementById("${part}").textContent))
      .observe(document.getElementById("${part}"), { childList: true, characterData: true, subtree: true }),
    window.lostSocket = window.lastSocket,
    window.lastSocket.close(${LOST})
  )`);
  await waitUntil(view, `window.lastSocket !== window.lostSocket && window.said.length >= 2`);

  return await view.evaluate("window.said[0]");
}

test(
  "friends gather by the invite, get ready, play together, and who leaves goes back to the room alone",
  async () => {
    await using host = await openGame();
    const invite = await openRoom(host);

    await using friend = await openGame(invite, "Bia");

    await waitUntil(friend, `${PLAY} === "Estou pronto"`);
    await waitUntil(host, `${PLATES} === "Ana Você, líder; Bia Não pronto"`);

    expect(await host.evaluate(TEXT)).toBe("Esperando Bia.");

    await host.evaluate(click("play"));
    await friend.evaluate(click("play"));
    await waitUntil(host, CAN_PLAY);

    expect(await host.evaluate(IS_GATHERING)).toBe(true);
    expect(await friend.evaluate(PLAY)).toBe("Ainda não estou pronto");

    await host.evaluate(click("play"));
    await waitUntil(host, `${IS_PLAYING} && ${TAGS} === "Bia"`);
    await waitUntil(friend, `${IS_PLAYING} && ${TAGS} === "Ana"`);

    expect(await host.evaluate(FRIENDS)).toBe("Amigos 2/4");
    expect(await friend.evaluate(NAME)).toBe("Bia");

    await friend.evaluate(`document.querySelector('#places a[href="#lagoa"]').click()`);
    await waitUntil(friend, `${HERE} === "Lagoa"`);

    expect(await host.evaluate(HERE)).toBe("Rancho");

    await friend.evaluate(click("leave-match"));
    await waitUntil(host, `${FRIENDS} === "Amigos 1/4" && ${TAGS} === ""`);

    expect(await friend.evaluate(IS_GATHERING)).toBe(true);
    expect(await friend.evaluate(PLATES)).toBe("Bia Você, pronto");
    expect(await friend.evaluate("location.search")).toBe("");
  },
  TEST_MS,
);

test(
  "who loses the connection is told so, and comes back to the same place of the room and of the match",
  async () => {
    await using view = await openGame();

    await openRoom(view);

    expect(await loseConnection(view, "lobby-text")).toBe("A conexão caiu. Voltando para a sala…");

    await waitUntil(view, `${PLATES} === "Ana Você, líder" && ${CAN_PLAY}`);
    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);

    expect(await loseConnection(view, "status")).toBe("A conexão caiu. Voltando para a sala…");
    expect(await view.evaluate(STATUS)).toBe("");
    expect(await view.evaluate(NAME)).toBe("Ana");
  },
  TEST_MS,
);

test.each([
  ["ABCDEFGH", "Esta sala não existe mais."],
  ["nada", "Este convite não está completo."],
])(
  "an invite to %s tells what is wrong, and the person can still play alone",
  async (room, problem) => {
    await using view = await openGame(`${pages.url.href}?sala=${room}`);

    await waitUntil(view, `${TEXT}.startsWith("${problem}")`);

    expect(await view.evaluate("location.search")).toBe("");

    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);

    expect(await view.evaluate(FRIENDS)).toBe("Amigos");
  },
  TEST_MS,
);

test(
  "the room works with the keyboard alone, and the focus is never lost",
  async () => {
    await using view = await openGame();

    await pressEnter(view, INVITE);
    await waitUntil(view, `document.getElementById("contacts").open`);
    await pressEnter(view, `document.getElementById("contacts-copy")`);
    await waitUntil(view, `!document.getElementById("lobby-invite").hidden`);

    const invite = String(await view.evaluate(`document.getElementById("lobby-address").value`));

    await view.evaluate(`${INVITE}.focus()`);

    await using friend = await sendFriend(invite);

    await waitUntil(view, `${PLATES}.includes("Bia")`);

    expect(await view.evaluate(FOCUS)).toBe("play");

    friend.close();
    await pressEnter(view, `document.getElementById("leave-room")`);

    expect(await view.evaluate(FOCUS)).toBe("play");

    await pressEnter(view, `document.getElementById("play")`);
    await waitUntil(view, IS_PLAYING);
  },
  TEST_MS,
);

test(
  "no window of the match stays open over the room",
  async () => {
    await using view = await openGame();

    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);
    await view.evaluate(`void (
      document.getElementById("friends").showPopover(),
      document.getElementById("fallen").showModal(),
      document.getElementById("leave-match").click()
    )`);

    expect(await view.evaluate(IS_GATHERING)).toBe(true);
    expect(
      await view.evaluate(`document.querySelectorAll("dialog[open], :popover-open").length`),
    ).toBe(0);
    expect(await view.evaluate(FOCUS)).toBe("play");
  },
  TEST_MS,
);

test(
  "the menu does not stop a match with friends, and nothing pressed over it plays",
  async () => {
    await using view = await openGame();
    const guard = `Number(document.getElementById("parry").style.getPropertyValue("--share"))`;
    const walk = { code: "KeyW", key: "w" };

    await openRoom(view);
    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);
    await view.evaluate(click("parry"));
    await waitUntil(view, `${guard} > 0 && ${guard} < 1`);
    await view.evaluate(click("menu-button"));
    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...walk });
    await waitUntil(view, `${guard} === 1`);

    expect(await view.evaluate(`document.getElementById("menu").open`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("menu-note").hidden`)).toBe(false);
    expect(await view.evaluate(`document.getElementById("step-walk").hidden`)).toBe(false);

    await view.evaluate(click("menu-close"));
    await waitUntil(view, `document.getElementById("step-walk").hidden`); // the key is still held
    await view.evaluate(click("menu-button"));
    await view.evaluate(click("menu-leave"));

    expect(await view.evaluate(IS_GATHERING)).toBe(true);
    expect(await view.evaluate("location.search")).toBe("");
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

test(
  "in every size, no part of a room with friends covers another one or leaves the window",
  async () => {
    await using view = await openGame();
    const invite = await openRoom(view);

    await using _second = await sendFriend(invite, "WWWWWWWWWWWWWW");
    await using _third = await sendFriend(invite, "Caio");

    await waitUntil(view, `${PLATES}.split("; ").length === 3`);
    await view.evaluate(
      `void window.lastSocket.dispatchEvent(new MessageEvent("message", { data: '{"kind":"coins","coins":999999}' }))`,
    );

    for (const [width, height] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const problems = await view.evaluate(`(async () => {
        const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        await frame();
        await frame();

        const textBox = document.createRange();

        textBox.setStart(document.getElementById("lobby-goal"), 0);
        textBox.setEnd(document.getElementById("lobby-text"), 1);

        const parts = [
          ["text", textBox],
          ...[...document.querySelectorAll("#lobby-title, #lobby-coins, #spots .plate, #spots .invite, #lobby-actions > :not(#hero-choice), #hero-choice label, #menu-button, #account-button, #contacts-button")]
            .map((part) => [part.id || part.innerText.replace(/\\s+/g, " "), part]),
        ]
          .map(([id, part]) => ({ id, box: part.getBoundingClientRect() }))
          .filter(({ box }) => box.width > 0);
        const isOver = ({ box: one }, { box: other }) =>
          one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;

        return {
          size: [innerWidth, innerHeight],
          parts: parts.length,
          over: parts.flatMap((one, place) =>
            parts.slice(place + 1).filter((other) => isOver(one, other)).map(({ id }) => one.id + " / " + id),
          ),
          outside: parts
            .filter(({ box }) => box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight)
            .map(({ id }) => id),
        };
      })()`);

      expect(problems).toEqual({ size: [width, height], parts: 15, over: [], outside: [] });
    }
  },
  TEST_MS,
);

test(
  "in every size, the window of the match fits and does not cover its own button",
  async () => {
    await using view = await openGame();

    await openRoom(view);
    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);
    await view.evaluate(click("friends-button"));

    for (const [width, height] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const problems = await view.evaluate(`(() => {
        const box = (id) => document.getElementById(id).getBoundingClientRect();
        const [panel, button, leave] = ["friends", "friends-button", "leave-match"].map(box);

        return {
          isOpen: panel.width > 0,
          isOutside: panel.left < 0 || panel.right > innerWidth || panel.bottom > innerHeight,
          isCovering: panel.left < button.right && panel.right > button.left &&
            panel.top < button.bottom && panel.bottom > button.top,
          isCut: leave.bottom > panel.bottom,
        };
      })()`);

      expect(problems).toEqual({ isOpen: true, isOutside: false, isCovering: false, isCut: false });
    }
  },
  TEST_MS,
);

const PARTY = `[...document.querySelectorAll("#party li")].map((line) => line.innerText.trim() + "/" + line.querySelector(".role img").alt).join()`;

test(
  "the name that somebody chooses is the one that the friends see, and it stays after a reload",
  async () => {
    await using view = await openGame(pages.url.href, "Rita");
    const invite = await openRoom(view);

    await using bia = await sendFriend(invite, "Bia");

    await waitUntil(view, `${PLATES}.includes("Bia Não pronto")`);
    await view.evaluate(`document.querySelector("#spots .rename:not([hidden])").click()`);
    await view.evaluate(`document.getElementById("change-name-name").value = "<Ana>"`);
    await pressEnter(view, `document.getElementById("change-name-name")`);

    await waitUntil(
      view,
      `document.getElementById("change-name-problem").textContent.startsWith("Use letras")`,
    );

    await view.evaluate(`document.getElementById("change-name-name").value = " Rita  Clara "`);
    await pressEnter(view, `document.getElementById("change-name-name")`);
    await waitUntil(view, `${PLATES}.includes("Rita Clara Você, líder")`);
    await bia.until("waiting", ({ room }) => room.seats[0]?.nickname === "Rita Clara");
    await bia.send({ kind: "ready", isReady: true });
    await waitUntil(view, `${PLATES}.includes("Bia Pronto") && ${CAN_PLAY}`);
    await view.evaluate(click("play"));
    await waitUntil(view, `${IS_PLAYING} && ${TAGS} === "Bia"`);

    expect(await view.evaluate(NAME)).toBe("Rita Clara");
    expect(await view.evaluate(PARTY)).toBe("Bia/Espadachim");

    await view.evaluate(click("leave-match"));
    await view.navigate(pages.url.href);
    await waitUntil(view, `${PLATES} === "Rita Clara Você, pronto"`);
  },
  TEST_MS,
);

test(
  "each one plays with the hero that they chose, which stays after a reload",
  async () => {
    await using view = await openGame();
    const invite = await openRoom(view);
    const shot = `document.querySelector("#swing .name").textContent`;
    const arrow = { code: "ArrowRight", key: "ArrowRight", windowsVirtualKeyCode: 39 };

    await using bia = await sendFriend(invite, "Bia");

    await view.evaluate(`document.getElementById("hero-swordswoman").focus()`);
    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...arrow });
    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...arrow });
    await bia.until("waiting", ({ room }) => room.seats[0]?.hero === "iceArcher");
    await waitUntil(view, `${shot} === "Atirar"`);
    await bia.send({ kind: "choose", hero: "iceArcher" });
    await bia.send({ kind: "ready", isReady: true });
    await waitUntil(view, CAN_PLAY);
    await view.evaluate(click("play"));
    await waitUntil(view, `${IS_PLAYING} && ${TAGS} === "Bia"`);

    expect(await view.evaluate(PARTY)).toBe("Bia/Arqueira");
    expect(await view.evaluate(shot)).toBe("Atirar");
    expect(await view.evaluate(`document.querySelector("#parry .name").textContent`)).toBe(
      "Salto Glacial",
    );
    expect(
      await view.evaluate(
        `[...document.querySelectorAll("#step-parry > :not([hidden])")].map((part) => part.dataset.hero).join()`,
      ),
    ).toBe("iceArcher");

    await view.evaluate(click("leave-match"));
    await view.navigate(pages.url.href);
    await waitUntil(
      view,
      `document.getElementById("hero-iceArcher").checked && ${shot} === "Atirar"`,
    );
  },
  TEST_MS,
);

test.each(["void 0", click("skip-steps")])(
  "in every size, the friends of the party cover nothing and stay in the window, after: %s",
  async (prepare) => {
    await using view = await openGame();
    const invite = await openRoom(view);
    const friends = await Promise.all(
      ["WWWWWWWWWWWWWW", "Bia", "Caio"].map((name) => sendFriend(invite, name)),
    );

    await Promise.all(friends.map((friend) => friend.send({ kind: "ready", isReady: true })));
    await waitUntil(view, `${PLATES}.split(" Pronto").length === 4 && ${CAN_PLAY}`);
    await view.evaluate(click("play"));
    await waitUntil(view, `document.querySelectorAll("#party li").length === 3`);
    await view.evaluate(prepare);

    for (const [width, height] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const problems = await view.evaluate(`(() => {
        document.getElementById("target").hidden = false; // as in a fight

        const lines = [...document.querySelectorAll("#party li")].map((line) => line.getBoundingClientRect());
        const others = [
          ...document.querySelectorAll("#hero, #target, #goal, #first-steps, #menu-button, #map > button, #map > .ring, #moves > *"),
        ].map((part) => [part.id || part.className || part.tagName, part.getBoundingClientRect()]);

        return {
          size: [innerWidth, innerHeight],
          over: others
            .filter(([, other]) => lines.some((line) =>
              line.left < other.right && line.right > other.left && line.top < other.bottom && line.bottom > other.top,
            ))
            .map(([id]) => id),
          outside: lines.filter(({ left, right, top, bottom }) =>
            left < 0 || right > innerWidth || top < 0 || bottom > innerHeight,
          ).length,
        };
      })()`);

      expect(problems).toEqual({ size: [width, height], over: [], outside: 0 });
    }

    await Promise.all(friends.map((friend) => friend[Symbol.asyncDispose]()));
  },
  TEST_MS,
);
