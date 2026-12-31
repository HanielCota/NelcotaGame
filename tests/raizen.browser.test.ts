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

const Q = { key: "q", code: "KeyQ", windowsVirtualKeyCode: 81 };

function textOf(id: string): string {
  return `document.getElementById(${JSON.stringify(id)}).textContent`;
}

function isTired(id: string): string {
  return `document.getElementById(${JSON.stringify(id)}).dataset.tired === "true"`;
}

test(
  "Raizen throws a dagger, jumps to it, and comes back or strikes with a top that grew in the hand",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Ana", width: 1280, height: 720, isReady: IS_READY },
    );

    await view.evaluate(click("hero-stormRunner"));
    await view.evaluate(click("play-alone"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);

    expect(await view.evaluate(NAMES)).toEqual({
      form: "Execução Relâmpago",
      whirlwind: "Adaga Dimensional",
      dash: "Pião de Trovão",
      parry: "Salto Dimensional",
      "sky-sword": "Ascensão do Deus do Trovão",
      dodge: "Rolar e Retorno Instantâneo",
      swing: "Cortes Relâmpago",
    });
    expect(await view.evaluate(textOf("dagger-count"))).toBe("5");
    // Without a mark there is nowhere to go.
    expect(await view.evaluate(isTired("parry"))).toBe(true);
    expect(await view.evaluate(`document.getElementById("stage").hidden`)).toBe(true);

    await view.evaluate(click("whirlwind"));
    await waitUntil(view, `${textOf("dagger-count")} === "4" && !(${isTired("parry")})`);

    await view.evaluate(click("parry"));
    await waitUntil(view, `document.getElementById("stage").hidden === false`);

    expect(await view.evaluate(textOf("stage-name"))).toBe("Velocidade Divina");
    expect(await view.evaluate(textOf("stage-seconds"))).toBe("1");
    expect(await view.evaluate(`document.getElementById("guard-ready").hidden`)).toBe(false);

    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...Q });
    await Bun.sleep(500);

    // It still grows in the hand, so its wait did not start.
    expect(await view.evaluate(`document.getElementById("dash").dataset.ready`)).not.toBe("false");

    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...Q });
    await waitUntil(view, `document.getElementById("dash").dataset.ready === "false"`);
  },
  TEST_MS,
);
