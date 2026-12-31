import { afterAll, expect, test } from "bun:test";

import {
  signUp,
  startTestServer,
  type TestVisitor,
} from "../apps/server/src/accounts/test-accounts";
import { idOf, TestContacts } from "../apps/server/src/contacts/test-contacts";
import { TestPage } from "../apps/server/src/test-page";
import page from "../apps/web/src/app/index.html";
import { openPage, waitUntil } from "../apps/web/src/app/test-page";
import { findGame, setCookie } from "./test-game";

/* The friends of an account, from the username to the same room. */

const TEST_MS = 90_000;
const LOST = 4000; // any code that is not of who chose to leave
const LONG_NAME = "WWWWWWWWWWWWWW";

const NEW_ROOM = {
  kind: "join",
  room: null,
  ticket: null,
  place: "ranch",
  hero: "swordswoman",
  isAlone: false,
};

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

const LIST = `[...document.querySelectorAll("#contacts-list li")].map((line) => [...line.querySelectorAll("p, button:not([hidden])")].map((part) => part.textContent).join(" | ")).join("; ")`;
const NEWS = `document.getElementById("contacts-news").textContent`;
const STATE = `document.getElementById("contacts-state").textContent`;
const COUNT = `document.getElementById("contacts-count").textContent`;
const CALL = `document.getElementById("call-text").textContent`;
const FOCUS = `document.activeElement.id`;
const PLATES = `[...document.querySelectorAll("#spots .plate:not([hidden]) .name")].map((name) => name.textContent).join()`;
const IS_PLAYING = `document.getElementById("lobby").hidden && !document.getElementById("hud").hidden`;
const IS_HOME = `document.getElementById("status").textContent === "" && !document.getElementById("lobby").hidden && ${STATE} !== "Procurando os seus amigos…"`;
const IS_OPEN = `document.getElementById("contacts").open`;

async function openGame(visitor: TestVisitor, width = 480, height = 640): Promise<Bun.WebView> {
  return await openPage(pages.url.href, {
    width,
    height,
    script: findGame(game),
    async prepare(view) {
      await setCookie(view, pages.url, visitor.cookie);
    },
    isReady: IS_HOME,
  });
}

function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

function pressInList(text: string): string {
  return `[...document.querySelectorAll("#contacts-list button")].find((button) => button.textContent === "${text}").click()`;
}

async function pressEnter(view: Bun.WebView, id: string): Promise<void> {
  const key = { code: "Enter", key: "Enter", windowsVirtualKeyCode: 13 };

  await view.evaluate(`document.getElementById("${id}").focus({ focusVisible: true })`);
  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", text: "\r", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

async function typeUsername(view: Bun.WebView, username: string): Promise<void> {
  await view.evaluate(`document.getElementById("contacts-username").value = "${username}"`);
  await pressEnter(view, "contacts-username");
}

test(
  "a person finds a friend by the username, sees them online and brings them to the room",
  async () => {
    const [ana, bia] = await Promise.all([signUp(game, "Ana"), signUp(game, "Bia")]);

    await using friend = new TestContacts(game.url, bia);
    await using view = await openGame(ana);

    await pressEnter(view, "contacts-button");

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(STATE)).toStartWith("A sua lista está vazia.");
    expect(await view.evaluate(`document.getElementById("contacts-own").textContent`)).toBe("ana");

    await typeUsername(view, "a b");
    await waitUntil(view, `${NEWS}.startsWith("O usuário tem de")`);
    await typeUsername(view, "ninguem");
    await waitUntil(view, `${NEWS}.startsWith("Ninguém tem este usuário.")`);

    expect(await view.evaluate(`document.getElementById("contacts-username").value`)).toBe(
      "ninguem",
    );

    await typeUsername(view, "bia");
    await waitUntil(view, `${NEWS} === "Pedido enviado para bia."`);
    await waitUntil(view, `${LIST} === "Bia | bia · ainda não respondeu | Cancelar"`);

    await friend.ask({ kind: "accept", who: idOf(await friend.see({ Ana: "asking" }), "Ana") });
    await waitUntil(view, `${LIST} === "Bia | bia · online | Convidar | Remover"`);

    await view.evaluate(pressInList("Convidar"));
    await waitUntil(view, `${NEWS} === "Convite enviado para Bia."`);

    await friend.until("calls", ({ calls }) => calls.length === 1);

    const address = new URL(String(await view.evaluate("location.href")));
    const room = address.searchParams.get("sala");

    await using seat = new TestPage(game.url, bia);

    await seat.send({ ...NEW_ROOM, room });
    await waitUntil(view, `${PLATES} === "Ana,Bia"`);

    await waitUntil(view, `${LIST} === "Bia | bia · em uma sala | Convidar | Remover"`);

    await view.evaluate(click("contacts-close"));

    expect(await view.evaluate(FOCUS)).toBe("contacts-button");
  },
  TEST_MS,
);

test(
  "asking for the invite again while the room opens does not open another one",
  async () => {
    await using view = await openGame(await signUp(game, "Lia"));

    // Nothing arrives from the server between these presses, as in a slow network.
    await view.evaluate(`(() => {
      window.opened = 0;
      window.WebSocket = class extends window.WebSocket {
        constructor(address) {
          super(address);
          window.opened += 1;
        }
      };
      ${click("contacts-copy")};
      ${click("contacts-button")};
      ${click("contacts-copy")};
    })()`);
    await waitUntil(view, `${PLATES} === "Lia"`);

    expect(await view.evaluate(`window.opened`)).toBe(1);
  },
  TEST_MS,
);

test(
  "who is called in the middle of a match goes to the room of the friend, or stays where they are",
  async () => {
    const [caio, davi] = await Promise.all([signUp(game, "Caio"), signUp(game, "Davi")]);

    await using caller = new TestContacts(game.url, davi);
    await using asking = new TestContacts(game.url, caio);

    await asking.ask({ kind: "add", username: "davi" });

    const who = idOf(await caller.see({ Caio: "asking" }), "Caio");

    await caller.ask({ kind: "accept", who });

    await using seat = new TestPage(game.url, davi);

    await seat.send(NEW_ROOM);
    await seat.next("welcome");

    await using view = await openGame(caio);

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(await caller.ask({ kind: "invite", who })).toBeNull();

    await waitUntil(view, `${CALL} === "Davi chamou você para jogar."`);
    await view.evaluate(click("call-dismiss"));

    expect(await view.evaluate(CALL)).toBe("");
    expect(await view.evaluate(IS_PLAYING)).toBe(true);

    // What was dismissed does not come back, and what was not is still there.
    await view.reload();
    await waitUntil(view, IS_HOME);

    expect(await view.evaluate(CALL)).toBe("");

    await caller.ask({ kind: "invite", who });
    await waitUntil(view, `${CALL} !== ""`);
    await view.reload();
    await waitUntil(view, `${IS_HOME} && ${CALL} === "Davi chamou você para jogar."`);
    await pressEnter(view, "call-enter");
    await waitUntil(view, `${PLATES} === "Davi,Caio"`);

    expect(await view.evaluate(CALL)).toBe("");
    expect(await view.evaluate(FOCUS)).toBe("play");
  },
  TEST_MS,
);

test(
  "a request is counted on the button, a friend leaves only at the second press, and a lost line says so",
  async () => {
    const [edu, gil] = await Promise.all([signUp(game, "Edu"), signUp(game, "Gil")]);

    await using friend = new TestContacts(game.url, gil);

    await friend.ask({ kind: "add", username: "edu" });

    await using view = await openGame(edu);

    await waitUntil(view, `${COUNT} === "1"`);
    await view.evaluate(click("contacts-button"));

    expect(await view.evaluate(LIST)).toBe("Gil | gil · quer ser seu amigo | Aceitar | Recusar");

    await view.evaluate(pressInList("Aceitar"));
    await waitUntil(view, `${NEWS} === "Agora você e Gil são amigos." && ${COUNT} === ""`);

    // The server is knocked on again after a moment, and the list comes back by itself.
    await view.evaluate(`window.lastContacts.close(${LOST})`);
    await waitUntil(view, `${STATE}.startsWith("Sem conexão com o servidor.")`);
    await waitUntil(view, `${LIST} === "Gil | gil · online | Convidar | Remover"`);

    await view.evaluate(`document.querySelector("#contacts-list .quiet").focus()`);
    await view.evaluate(pressInList("Remover"));

    expect(await view.evaluate(LIST)).toBe("Gil | gil · online | Convidar | Remover mesmo?");

    await view.evaluate(pressInList("Remover mesmo?"));
    await waitUntil(view, `${NEWS} === "Gil saiu da sua lista." && ${LIST} === ""`);

    expect(await view.evaluate(FOCUS)).toBe("contacts-close");
  },
  TEST_MS,
);

const SIZES = [
  [320, 568],
  [390, 844],
  [740, 360],
  [844, 390],
  [1280, 720],
] as const;

/** What leaves the window, or is cut inside its box. */
const MISPLACED = `(() => {
  const parts = [...document.querySelectorAll("#contacts, #contacts input, #contacts button, #contacts-list li, #contacts-list p")]
    .filter((part) => part.getBoundingClientRect().width > 0);
  const box = document.querySelector("#contacts .sheet");

  return {
    size: [innerWidth, innerHeight],
    outside: parts
      .filter((part) => part.getBoundingClientRect().left < 0 || part.getBoundingClientRect().right > innerWidth)
      .map((part) => part.id || part.textContent),
    isSideways: box.scrollWidth > box.clientWidth,
    hasRoom: box.clientHeight >= 90,
    isCut: document.getElementById("contacts-copy").getBoundingClientRect().bottom > innerHeight,
  };
})()`;

/** What the note of a call covers in a match. */
const COVERED = `(() => {
  document.getElementById("target").hidden = false; // as in a fight

  const box = (part) => part.getBoundingClientRect();
  const note = box(document.getElementById("call"));
  const text = document.createRange();

  text.selectNodeContents(document.getElementById("call-text"));

  const isOver = (one, other) =>
    one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;
  const others = [...document.querySelectorAll("#hero, #goal, #target, #map > button, #map > .ring, #moves > *")];
  const menu = box(document.getElementById("menu-button"));

  return {
    size: [innerWidth, innerHeight],
    over: others.filter((part) => isOver(note, box(part))).map((part) => part.id || part.className),
    hidden: [box(text), box(document.getElementById("call-enter")), box(document.getElementById("call-dismiss"))]
      .filter((part) => isOver(menu, part)).length,
    isOutside: note.left < 0 || note.right > innerWidth || note.top < 0 || note.bottom > innerHeight,
  };
})()`;

test(
  "in every size, the window of the friends fits and the note of a call covers nothing of the match",
  async () => {
    const [hugo, wide, igor, joana] = await Promise.all([
      signUp(game, "Hugo"),
      signUp(game, LONG_NAME),
      signUp(game, "Igor"),
      signUp(game, "Joana"),
    ]);

    await using asking = new TestContacts(game.url, wide);
    await using second = new TestContacts(game.url, igor);
    await using third = new TestContacts(game.url, joana);
    await using answering = new TestContacts(game.url, hugo);

    await asking.ask({ kind: "add", username: "hugo" });
    await answering.ask({
      kind: "accept",
      who: idOf(await answering.see({ [LONG_NAME]: "asking" }), LONG_NAME),
    });

    // Enough people to fill the list, so its height is the one that the window gives.
    await second.ask({ kind: "add", username: "hugo" });
    await third.ask({ kind: "add", username: "hugo" });

    await using seat = new TestPage(game.url, wide);

    await seat.send(NEW_ROOM);
    await seat.next("welcome");

    await using view = await openGame(hugo);

    await view.evaluate(click("contacts-button"));
    await waitUntil(view, `${LIST}.includes("em uma sala")`);

    for (const [width, height] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);

      // eslint-disable-next-line no-await-in-loop -- the reason above
      expect(await view.evaluate(MISPLACED)).toEqual({
        size: [width, height],
        outside: [],
        isSideways: false,
        hasRoom: true,
        isCut: false,
      });
    }

    await view.evaluate(click("contacts-close"));
    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    const who = idOf(await asking.see({ Hugo: "online" }), "Hugo");

    await asking.ask({ kind: "invite", who });
    await waitUntil(view, `${CALL} !== ""`);

    for (const [width, height] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);

      // eslint-disable-next-line no-await-in-loop -- the reason above
      expect(await view.evaluate(COVERED)).toEqual({
        size: [width, height],
        over: [],
        hidden: 0,
        isOutside: false,
      });
    }
  },
  TEST_MS,
);
