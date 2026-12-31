import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { openAs } from "./test-game";
import { click } from "./test-view";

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

const IS_READY = `document.getElementById("status").textContent === "" && document.getElementById("play").ariaDisabled === "false"`;

/** The names of the moves that are on the screen, by the button of each one. */
const NAMES = `Object.fromEntries([...document.querySelectorAll("#moves button")].filter(({ hidden }) => !hidden).map((button) => [button.id, button.querySelector(".name").textContent]))`;

function nameIs(id: string, name: string): string {
  return `document.querySelector("#${id} .name").textContent === ${JSON.stringify(name)}`;
}

/** The buttons that cover each other, or leave a window of this size. */
const TANGLED = `(() => {
  const boxes = [...document.querySelectorAll("#moves button, #stage")]
    .map((part) => ({ id: part.id, box: part.getBoundingClientRect() }))
    .filter(({ box }) => box.width > 0);

  return boxes.flatMap(({ id, box }, place) => [
    ...(box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight ? [id] : []),
    ...boxes.slice(place + 1).filter(({ box: other }) =>
      box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top,
    ).map((other) => id + " / " + other.id),
  ]);
})()`;

test(
  "one key changes what every button of Caetano does, and nobody else has that button",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Ana", width: 1280, height: 720, isReady: IS_READY },
    );

    await view.evaluate(click("hero-leafSwordsman"));
    await view.evaluate(click("play-alone"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);

    expect(await view.evaluate(NAMES)).toEqual({
      form: "Liberação das Folhas",
      whirlwind: "Raio Branco",
      dash: "Prisão de Luz",
      parry: "Passo Relâmpago",
      "sky-sword": "Liberação Suprema",
      dodge: "Rolar e Imagem Residual",
      swing: "Corte Nobre",
    });
    expect(await view.evaluate(`document.getElementById("flash-count").textContent`)).toBe("3");
    expect(await view.evaluate(`document.getElementById("stage").hidden`)).toBe(true);
    expect(await view.evaluate(TANGLED)).toEqual([]);

    const key = { key: "v", code: "KeyV", windowsVirtualKeyCode: 86 };

    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...key });
    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
    await waitUntil(view, nameIs("form", "Reconstrução"));

    expect(await view.evaluate(NAMES)).toEqual({
      form: "Reconstrução",
      whirlwind: "Controle Absoluto",
      dash: "Explosão Celestial",
      parry: "Passo Relâmpago",
      "sky-sword": "Liberação Suprema",
      dodge: "Rolar e Muralha Espiritual",
      swing: "Corrente de Lâminas",
    });
  },
  TEST_MS,
);

test(
  "the other heroes keep the usual buttons",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Bia", width: 390, height: 844, isReady: IS_READY },
    );

    await view.evaluate(click("hero-swordswoman"));
    await view.evaluate(click("play-alone"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);

    expect(await view.evaluate(`document.getElementById("form").hidden`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("flash-count").hidden`)).toBe(true);
    expect(await view.evaluate(`document.getElementById("roll-name").textContent`)).toBe("Rolar");
  },
  TEST_MS,
);
