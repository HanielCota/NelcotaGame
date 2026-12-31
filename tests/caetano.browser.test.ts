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

const SIZES = [
  [320, 640, true],
  [390, 844, true],
  [740, 360, true],
  [768, 1024, true],
  [600, 800, false],
  [761, 600, false],
  [1280, 720, false],
] as const;

/** The round buttons that cover each other, and the parts that leave the window or cover who plays. */
const TANGLED = `(() => {
  const boxOf = (part) => part.getBoundingClientRect();
  const skills = [...document.querySelectorAll("#moves > .skill:not([hidden])")].map((part) => {
    const { left, top, width } = boxOf(part);

    return { id: part.id, x: left + width / 2, y: top + width / 2, radius: width / 2 };
  });
  const hero = boxOf(document.getElementById("hero"));
  const stage = document.getElementById("stage");

  stage.hidden = false; // as in a transformation

  const plate = boxOf(stage);

  stage.hidden = true;

  const isAwayFrom = (box) =>
    box.right <= hero.left || box.left >= hero.right || box.bottom <= hero.top || box.top >= hero.bottom;

  return [
    ...skills.flatMap((one, place) =>
      skills
        .slice(place + 1)
        .filter((other) => Math.hypot(one.x - other.x, one.y - other.y) < one.radius + other.radius)
        .map(({ id }) => one.id + " / " + id),
    ),
    ...skills
      .filter(({ x, y, radius }) => {
        const box = { left: x - radius, right: x + radius, top: y - radius, bottom: y + radius };

        return !isAwayFrom(box) || box.left < 0 || box.right > innerWidth || box.bottom > innerHeight;
      })
      .map(({ id }) => id),
    ...(isAwayFrom(plate) && plate.left >= 0 && plate.right <= innerWidth ? [] : ["stage"]),
  ];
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
  "in every size, the button of the stages has a place of its own",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Caio", width: 1280, height: 720, isReady: IS_READY },
    );

    await view.evaluate(click("hero-leafSwordsman"));
    await view.evaluate(click("play-alone"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);

    for (const [width, height, isTouch] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.cdp("Emulation.setTouchEmulationEnabled", { enabled: isTouch, maxTouchPoints: 1 });
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const tangled = await view.evaluate(TANGLED);

      expect({ width, height, tangled }).toEqual({ width, height, tangled: [] });
    }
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
