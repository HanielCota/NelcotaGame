import { afterAll, expect, test } from "bun:test";

import {
  newAccount,
  PASSWORD,
  signUp,
  startTestServer,
  TestVisitor,
} from "../apps/server/src/accounts/test-accounts";
import { TestPage } from "../apps/server/src/test-page";
import page from "../apps/web/src/app/index.html";
import { openPage, waitUntil } from "../apps/web/src/app/test-page";
import { cookieOf, findGame, setCookie } from "./test-game";
import { click, press, pressEnter, textOf, type } from "./test-view";

const TEST_MS = 90_000;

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

const NAME = textOf("account-button-name");
const TEXT = textOf("lobby-text");
const PLAY = textOf("play");
const PLATES = `[...document.querySelectorAll("#spots .plate:not([hidden]) .name")].map((name) => name.textContent).join()`;
const IS_OPEN = `document.getElementById("account").open`;
const IS_ASKED = `!document.getElementById("to-account").hidden && document.getElementById("tabs").hidden && document.getElementById("account-button").hidden`;
const EYE = `[
  document.getElementById("sign-in-password").type,
  document.querySelector("#sign-in-form .reveal").ariaPressed,
]`;
const FOCUS = "document.activeElement.id";

async function openLobby(
  address = pages.url.href,
  cookie: string | null = null,
): Promise<Bun.WebView> {
  return await openPage(address, {
    width: 480,
    height: 640,
    script: findGame(game),
    async prepare(view) {
      await view.cdp("Network.clearBrowserCookies"); // all the views of a test file share them

      if (cookie !== null) {
        await setCookie(view, pages.url, cookie);
      }
    },
    isReady: `!document.getElementById("lobby").hidden`,
  });
}

test(
  "who was invited makes an account with the keyboard, and then enters the room of the friend",
  async () => {
    const { username = "", email = "" } = newAccount("Ana.Clara");

    await using friend = new TestPage(game.url, { cookie: await cookieOf(game, "Rui") });

    await friend.send({
      kind: "join",
      room: null,
      ticket: null,
      place: "ranch",
      hero: "swordswoman",
      isAlone: false,
    });

    const { room } = await friend.next("welcome");

    await using view = await openLobby(`${pages.url.href}?sala=${room}`);

    expect(await view.evaluate(IS_ASKED)).toBe(true);
    expect(await view.evaluate(TEXT)).toStartWith("Um amigo chamou você.");
    expect(await view.evaluate(PLAY)).toBe("Criar conta");

    await view.evaluate(`document.getElementById("play").focus()`);
    await pressEnter(view);

    expect(await view.evaluate(FOCUS)).toBe("sign-up-username");

    await type(view, "sign-up-username", username);
    await type(view, "sign-up-email", email);
    await type(view, "sign-up-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${PLATES} === "Rui,Ana.Clara" && !${IS_OPEN}`);

    expect(await view.evaluate(NAME)).toBe("Ana.Clara");
    expect(await view.evaluate(FOCUS)).toBe("play");
    expect(await view.evaluate(`document.getElementById("sign-up-password").value`)).toBe("");
    expect(await view.evaluate("document.cookie")).toBe("");
  },
  TEST_MS,
);

test(
  "who has an account is still signed in after a reload, and signs out to the start",
  async () => {
    await using view = await openLobby(pages.url.href, await cookieOf(game, "Lia"));

    expect(await view.evaluate(NAME)).toBe("Lia");
    expect(await view.evaluate(PLAY)).toBe("Jogar");

    await view.navigate(pages.url.href);
    await waitUntil(view, `${NAME} === "Lia"`);
    await view.evaluate(click("account-button"));
    await view.evaluate(click("signed-in-submit"));
    await waitUntil(view, `${IS_ASKED} && !${IS_OPEN}`);

    expect(await view.evaluate(FOCUS)).toBe("play");
    expect(await view.evaluate(PLAY)).toBe("Criar conta");
  },
  TEST_MS,
);

test(
  "a wrong password is told beside the form, nothing typed is lost, and a double press asks once",
  async () => {
    await signUp(game, "Bia");

    await using view = await openLobby();

    await view.evaluate(click("to-account"));

    expect(await view.evaluate(FOCUS)).toBe("sign-in-username");

    await type(view, "sign-in-username", "bia");
    await type(view, "sign-in-password", "nothing1");
    await view.evaluate("void (window.asked = [])");
    await view.evaluate(`${click("sign-in-submit")}, ${click("sign-in-submit")}`);
    await waitUntil(view, `${textOf("sign-in-problem")} === "Usuário ou senha errados."`);

    expect(await view.evaluate("window.asked")).toEqual(["/api/auth/sign-in/username"]);
    expect(await view.evaluate(FOCUS)).toBe("sign-in-password");
    expect(await view.evaluate("document.activeElement.ariaInvalid")).toBe("true");
    expect(await view.evaluate(`document.getElementById("sign-in-username").value`)).toBe("bia");

    await type(view, "sign-in-password", PASSWORD);

    expect(await view.evaluate(textOf("sign-in-problem"))).toBe("");
    expect(await view.evaluate(EYE)).toEqual(["password", "false"]);

    await view.evaluate(`document.querySelector("#sign-in-form .reveal").click()`);

    expect(await view.evaluate(EYE)).toEqual(["text", "true"]);

    await view.evaluate(`document.getElementById("sign-in-password").focus()`);
    await pressEnter(view);
    // The browser tells that the window closed a moment after the name is there.
    await waitUntil(view, `${NAME} === "Bia" && ${EYE}.join() === "password,false"`);

    expect(await view.evaluate(FOCUS)).toBe("play");
  },
  TEST_MS,
);

test(
  "what is typed stays when the window opens again right after it closed, and the old password goes",
  async () => {
    await using view = await openLobby();

    await view.evaluate(click("to-account"));
    await type(view, "sign-in-password", "nothing1");

    // In one go, because the browser only tells a moment later that the window closed.
    const typed = await view.evaluate(`(async () => {
      const username = document.getElementById("sign-in-username");
      const hasClosed = new Promise((resolve) => {
        document.getElementById("account").addEventListener("close", resolve, { once: true });
      });

      ${click("account-close")};
      ${click("to-account")};
      username.value = "bia";
      await hasClosed;

      return [username.value, document.getElementById("sign-in-password").value];
    })()`);

    expect(typed).toEqual(["bia", ""]);
  },
  TEST_MS,
);

test(
  "a new account is refused by the browser or by the server, both say why, and nobody plays",
  async () => {
    await signUp(game, "Caio");

    await using view = await openLobby();

    await view.evaluate(click("to-account"));
    await view.evaluate(`document.querySelector('#sign-in-form [data-page="sign-up"]').click()`);

    expect(await view.evaluate(FOCUS)).toBe("sign-up-username");

    await type(view, "sign-up-username", "José");
    await type(view, "sign-up-email", "jose@example.com");
    await type(view, "sign-up-password", "short");
    await view.evaluate(click("sign-up-submit"));

    expect(await view.evaluate(FOCUS)).toBe("sign-up-username");
    expect(
      await view.evaluate(
        `[...document.querySelectorAll("#sign-up-form :invalid")].map(({ id }) => id)`,
      ),
    ).toEqual(["sign-up-username", "sign-up-password"]);

    await type(view, "sign-up-username", "CAIO");
    await type(view, "sign-up-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${textOf("sign-up-problem")}.startsWith("Este usuário já existe.")`);

    expect(await view.evaluate(FOCUS)).toBe("sign-up-username");

    await type(view, "sign-up-username", "Dora");
    await type(view, "sign-up-email", "dora@example"); // enough for the browser, and not for the server
    await pressEnter(view);
    await waitUntil(view, `${textOf("sign-up-problem")} === "Este email não está completo."`);

    expect(await view.evaluate(FOCUS)).toBe("sign-up-email");

    await view.evaluate("void (window.isServerDown = true)");
    await pressEnter(view);
    await waitUntil(view, `${textOf("sign-up-problem")}.startsWith("O servidor não respondeu.")`);
    await press(view, "Escape", 27);

    expect(await view.evaluate(IS_OPEN)).toBe(false);

    await view.evaluate(click("play"));

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(`document.getElementById("hud").hidden`)).toBe(true);
  },
  TEST_MS,
);

test(
  "without the server nobody enters, and trying again finds the account",
  async () => {
    await using view = await openLobby(pages.url.href, await cookieOf(game, "Lara"));

    await view.evaluate(`sessionStorage.isServerDown = "yes"`);
    await view.navigate(pages.url.href);
    await waitUntil(view, `${PLAY} === "Tentar de novo"`);

    expect(await view.evaluate(TEXT)).toStartWith("O servidor do jogo não respondeu");
    expect(await view.evaluate(`document.getElementById("tabs").hidden`)).toBe(true);

    await view.evaluate(`sessionStorage.removeItem("isServerDown")`);
    await view.evaluate(click("play"));
    await waitUntil(view, `${PLAY} === "Jogar" && ${NAME} === "Lara"`);
  },
  TEST_MS,
);

test(
  "who was signed out by another device is asked for the account when they open a room",
  async () => {
    const cookie = await cookieOf(game, "Davi");

    await using view = await openLobby(pages.url.href, cookie);

    const phone = new TestVisitor(game);

    phone.cookie = cookie;
    await phone.ask("/sign-out", {});
    await view.evaluate(click("play"));
    await view.evaluate(click("play-together"));
    await waitUntil(view, IS_ASKED);

    expect(await view.evaluate(PLAY)).toBe("Criar conta");
  },
  TEST_MS,
);
