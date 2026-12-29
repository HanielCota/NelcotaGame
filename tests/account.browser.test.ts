import { afterAll, expect, test } from "bun:test";

import {
  newAccount,
  PASSWORD,
  signUp,
  startTestServer,
} from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/wait-until";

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

/** The page always looks for the same port, which may be busy in the machine of the tests. */
const FIND_GAME = `(() => {
  const ask = window.fetch;

  window.asked = [];
  window.fetch = (asked, options) => {
    const url = URL.parse(String(asked)); // the files of the game come as a Request, and stay as they are

    if (url === null || !url.pathname.startsWith("/api/auth")) {
      return ask(asked, options);
    }

    url.port = window.isServerDown ? "1" : "${game.url.port}";
    window.asked.push(url.pathname);

    return ask(url, options);
  };
})()`;

const NAME = `document.getElementById("account-name").textContent`;
const PLATE = `document.querySelector("#spots .plate:not([hidden]) .title").textContent`;
const IS_OPEN = `document.getElementById("account").open`;
const EYE = `[
  document.getElementById("sign-in-password").type,
  document.getElementById("sign-in-reveal").ariaPressed,
]`;
const FOCUS = "document.activeElement.id";

async function openLobby(): Promise<Bun.WebView> {
  const view = new Bun.WebView({ backend: { type: "chrome", url: false } });

  await view.navigate("about:blank");
  await view.resize(480, 640);
  await view.cdp("Page.enable");
  await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: FIND_GAME });
  await view.navigate(pages.url.href);
  await waitUntil(view, `!document.getElementById("lobby").hidden`);

  return view;
}

function click(id: string): string {
  return `document.getElementById("${id}").click()`;
}

function textOf(id: string): string {
  return `document.getElementById("${id}").textContent`;
}

/** Writes as a person does, so the browser checks the size of what was typed. */
async function type(view: Bun.WebView, id: string, text: string): Promise<void> {
  await view.evaluate(`document.getElementById("${id}").select()`);
  await view.evaluate(`document.getElementById("${id}").focus()`);
  await view.cdp("Input.insertText", { text });
}

async function press(view: Bun.WebView, key: string, code: number, text?: string): Promise<void> {
  const event = { key, code: key, windowsVirtualKeyCode: code };

  await view.cdp("Input.dispatchKeyEvent", {
    type: "keyDown",
    ...event,
    ...(text === undefined ? {} : { text }),
  });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...event });
}

async function pressEnter(view: Bun.WebView): Promise<void> {
  await press(view, "Enter", 13, "\r");
}

test(
  "somebody makes an account with the keyboard, is still signed in after a reload, and signs out",
  async () => {
    const { username = "", email = "" } = newAccount("Ana.Clara");

    await using view = await openLobby();

    expect(await view.evaluate(NAME)).toBe("Entrar");

    await view.evaluate(`document.getElementById("account-button").focus()`);
    await pressEnter(view);

    expect(await view.evaluate(FOCUS)).toBe("sign-in-username");

    await view.evaluate(click("to-sign-up"));

    expect(await view.evaluate(FOCUS)).toBe("sign-up-username");

    await type(view, "sign-up-username", username);
    await type(view, "sign-up-email", email);
    await type(view, "sign-up-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${NAME} === "Ana.Clara" && !${IS_OPEN}`);

    expect(await view.evaluate(PLATE)).toBe("Ana.Clara");
    expect(await view.evaluate(FOCUS)).toBe("account-button");
    expect(await view.evaluate(`document.getElementById("sign-up-password").value`)).toBe("");
    expect(await view.evaluate("document.cookie")).toBe("");

    await view.navigate(pages.url.href);
    await waitUntil(view, `${NAME} === "Ana.Clara"`);
    await view.evaluate(click("account-button"));

    expect(await view.evaluate(textOf("signed-in-name"))).toBe("Ana.Clara");

    await view.evaluate(click("signed-in-submit"));
    await waitUntil(view, `${NAME} === "Entrar" && !${IS_OPEN}`);

    expect(await view.evaluate(PLATE)).toBe("Espadachim");
  },
  TEST_MS,
);

test(
  "a wrong password is told beside the form, nothing typed is lost, and a double press asks once",
  async () => {
    await signUp(game, "Bia");

    await using view = await openLobby();

    await view.evaluate(click("account-button"));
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

    await view.evaluate(click("sign-in-reveal"));

    expect(await view.evaluate(EYE)).toEqual(["text", "true"]);

    await view.evaluate(`document.getElementById("sign-in-password").focus()`);

    await pressEnter(view);
    await waitUntil(view, `${NAME} === "Bia"`);

    expect(await view.evaluate(EYE)).toEqual(["password", "false"]);
  },
  TEST_MS,
);

test(
  "a new account is refused by the browser or by the server, and both say why",
  async () => {
    await signUp(game, "Caio");

    await using view = await openLobby();

    await view.evaluate(click("account-button"));
    await view.evaluate(click("to-sign-up"));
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

    expect(await view.evaluate(`document.getElementById("hud").hidden`)).toBe(false);
  },
  TEST_MS,
);

const SIZES = [
  [320, 640],
  [390, 844],
  [740, 360],
  [1280, 720],
] as const;

test(
  "in every size, the window of the account fits and all of it can be reached",
  async () => {
    await using view = await openLobby();

    await view.evaluate(click("account-button"));
    await view.evaluate(click("to-sign-up"));

    for (const [width, height] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const problems = await view.evaluate(`(() => {
        const dialog = document.getElementById("account");
        const { left, right, top, bottom } = dialog.getBoundingClientRect();
        const last = document.getElementById("to-sign-in");

        last.scrollIntoView();

        return {
          size: [innerWidth, innerHeight],
          isOutside: left < 0 || right > innerWidth || top < 0 || bottom > innerHeight,
          isWide: dialog.scrollWidth > dialog.clientWidth,
          isCut: last.getBoundingClientRect().bottom > bottom,
        };
      })()`);

      expect(problems).toEqual({
        size: [width, height],
        isOutside: false,
        isWide: false,
        isCut: false,
      });
    }
  },
  TEST_MS,
);
