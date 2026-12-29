import { afterAll, expect, test } from "bun:test";

import { PASSWORD, signUp, startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { openPage, waitUntil } from "../apps/web/src/app/test-page";
import { findGame, setCookie } from "./test-game";
import { click, pressEnter, textOf, type } from "./test-view";

const TEST_MS = 90_000;
const NEW_PASSWORD = "manga-verde-77";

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

const DONE = textOf("account-done");
const IS_OPEN = `document.getElementById("account").open`;
const IS_ASKED = `!document.getElementById("to-account").hidden && !${IS_OPEN}`;

async function openAccount(name: string): Promise<Bun.WebView> {
  const { cookie } = await signUp(game, name);
  const view = await openPage(pages.url.href, {
    width: 480,
    height: 640,
    script: findGame(game),
    async prepare(opened) {
      await setCookie(opened, pages.url, cookie);
    },
    // The account is known before the scene, and until the room opens nobody can press anything.
    isReady: `!document.getElementById("lobby").hidden && !document.getElementById("account-button").hidden`,
  });

  await view.evaluate(click("account-button"));

  return view;
}

async function goTo(view: Bun.WebView, change: string): Promise<void> {
  await view.evaluate(`document.querySelector('#signed-in-form [data-page="${change}"]').click()`);
}

test(
  "somebody changes everything in the account, and sees each change",
  async () => {
    await using view = await openAccount("Ana");

    expect(await view.evaluate(textOf("account-email"))).toBe("ana@example.com");

    await goTo(view, "change-name");

    expect(await view.evaluate(`document.getElementById("change-name-name").value`)).toBe("Ana");

    await type(view, "change-name-name", " João  Zé ");
    await pressEnter(view);
    await waitUntil(view, `${DONE} === "Nome mudado."`);

    expect(await view.evaluate(textOf("account-name"))).toBe("João Zé");
    expect(await view.evaluate(`document.querySelector("#spots .title").textContent`)).toBe(
      "João Zé",
    );
    expect(await view.evaluate("document.activeElement.dataset.page")).toBe("change-name");

    await goTo(view, "change-username");
    await type(view, "change-username-username", "Joao");
    await type(view, "change-username-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${textOf("account-username")} === "joao"`);
    await goTo(view, "change-email");
    await type(view, "change-email-email", "Joao@example.com");
    await type(view, "change-email-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${textOf("account-email")} === "joao@example.com"`);
    await goTo(view, "change-password");
    await type(view, "change-password-current", PASSWORD);
    await type(view, "change-password-password", NEW_PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${DONE}.startsWith("Senha mudada.")`);
    await goTo(view, "devices");
    await view.evaluate(click("devices-submit"));
    await waitUntil(view, `${DONE}.startsWith("Os outros aparelhos")`);
    await view.evaluate(click("signed-in-submit"));
    await waitUntil(view, IS_ASKED);
    await view.evaluate(click("to-account"));
    await type(view, "sign-in-username", "joao");
    await type(view, "sign-in-password", NEW_PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${textOf("account-button-name")} === "João Zé"`);
  },
  TEST_MS,
);

test(
  "a change is refused beside the field that fixes it, and deleting asks for the password",
  async () => {
    await signUp(game, "Caio");

    await using view = await openAccount("Bia");

    await goTo(view, "change-username");
    await type(view, "change-username-username", "caio");
    await type(view, "change-username-password", "not-the-password");
    await pressEnter(view);
    await waitUntil(view, `${textOf("change-username-problem")} === "Senha errada."`);

    expect(await view.evaluate("document.activeElement.id")).toBe("change-username-password");

    await type(view, "change-username-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${textOf("change-username-problem")}.startsWith("Este usuário já")`);
    await view.evaluate(
      `document.querySelector('#change-username-form [data-page="signed-in"]').click()`,
    );

    expect(await view.evaluate(`document.getElementById("change-username-password").value`)).toBe(
      "",
    );

    await goTo(view, "change-email");
    await type(view, "change-email-email", "caio@example.com");
    await type(view, "change-email-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, `${textOf("change-email-problem")} === "Este email já tem uma conta."`);
    await view.evaluate(
      `document.querySelector('#change-email-form [data-page="signed-in"]').click()`,
    );

    expect(await view.evaluate(textOf("account-email"))).toBe("bia@example.com");

    await goTo(view, "delete-account");
    await type(view, "delete-account-password", "not-the-password");
    await pressEnter(view);
    await waitUntil(view, `${textOf("delete-account-problem")} === "Senha errada."`);
    await type(view, "delete-account-password", PASSWORD);
    await pressEnter(view);
    await waitUntil(view, IS_ASKED);
    await view.navigate(pages.url.href);
    await waitUntil(view, `!document.getElementById("lobby").hidden`);

    expect(await view.evaluate(IS_ASKED)).toBe(true);
  },
  TEST_MS,
);

const SIZES = [
  [320, 640],
  [390, 844],
  [740, 360],
  [1280, 720],
] as const;

const CHECK_PAGES = `["sign-in", "sign-up", "signed-in", "change-name", "change-username", "change-email", "change-password", "devices", "delete-account"].flatMap((name) => {
  const dialog = document.getElementById("account");

  for (const form of dialog.querySelectorAll("form")) {
    form.hidden = form.id !== name + "-form";
  }

  const { left, right, top, bottom } = dialog.getBoundingClientRect();
  const last = document.querySelector("#" + name + "-form > button:last-of-type");

  last.scrollIntoView();

  const isOutside = left < 0 || right > innerWidth || top < 0 || bottom > innerHeight;
  const isWide = dialog.scrollWidth > dialog.clientWidth;
  const isCut = last.getBoundingClientRect().bottom > bottom;

  return isOutside || isWide || isCut ? [{ name, isOutside, isWide, isCut }] : [];
})`;

const CHECK_WAYS_IN = `(() => {
  const [text, up, into] = ["lobby-text", "play", "to-account"]
    .map((id) => document.getElementById(id).getBoundingClientRect());
  const isApart = up.bottom <= into.top || into.right <= up.left;

  return isApart && up.height >= 44 && into.height >= 44 && text.bottom <= up.top &&
    Math.min(up.left, into.left) >= 0 && Math.max(up.right, into.right) <= innerWidth &&
    Math.max(up.bottom, into.bottom) <= innerHeight;
})()`;

test(
  "in every size, each page of the account and the two ways in fit and can be reached",
  async () => {
    await using view = await openAccount("WWWWWWWWWWWWWW");

    const checkSizes = async (code: string): Promise<unknown[]> => {
      const answers: unknown[] = [];

      for (const [width, height] of SIZES) {
        // eslint-disable-next-line no-await-in-loop -- one size after the other, in the same window
        await view.resize(width, height);
        // eslint-disable-next-line no-await-in-loop -- the reason above
        answers.push(await view.evaluate(code));
      }

      return answers;
    };

    expect(await checkSizes(CHECK_PAGES)).toEqual([[], [], [], []]);

    await view.evaluate(click("signed-in-submit"));
    await waitUntil(view, IS_ASKED);

    expect(await checkSizes(CHECK_WAYS_IN)).toEqual([true, true, true, true]);
  },
  TEST_MS,
);
