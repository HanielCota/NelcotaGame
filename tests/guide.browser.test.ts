import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import { bag } from "../apps/server/src/profiles/tables";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { watchFights } from "./test-fight";
import { accountOf, cookieOf, openAs } from "./test-game";

const TEST_MS = 90_000; // more than a page may take to open, so the test says what was missing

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

const COUNT = `document.getElementById("step-count").textContent`;
const SHOWN = `[...document.querySelectorAll("#steps p:not([hidden])")].map(({ id }) => id).join()`;
const STEPS_HIDDEN = `document.getElementById("first-steps").hidden`;
const HINT_IS_ON = `document.getElementById("sprint").dataset.on === "true"`;
const TITLE = `document.getElementById("goal-title").textContent`;
const NEWS = `document.getElementById("news").textContent`;
const NEXT = `document.getElementById("goal-next").textContent`;

const IS_READY = `document.querySelector("#game canvas") !== null && document.getElementById("status").textContent === "" && document.getElementById("play").ariaDisabled === "false"`;

async function play(view: Bun.WebView): Promise<void> {
  await view.evaluate(`document.getElementById("play-alone").click()`);
  await waitUntil(view, `${NEXT} !== ""`);
}

async function openGame(name: string): Promise<Bun.WebView> {
  return await openAs({ pages, game }, { name, width: 480, height: 270, isReady: IS_READY });
}

/** With drinks in the bag, which put one more button among the skills. */
async function openWithDrinks(name: string): Promise<Bun.WebView> {
  await cookieOf(game, name);
  game.database
    .insert(bag)
    .values({ userId: accountOf(game, name), drinks: 3 })
    .run();

  return await openGame(name);
}

async function hold(view: Bun.WebView, key: { code: string; key: string }): Promise<void> {
  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...key });
}

async function release(view: Bun.WebView, key: { code: string; key: string }): Promise<void> {
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

test(
  "a new player reads the goal, where to go and one step at a time",
  async () => {
    await using view = await openGame("Ana");
    const walk = { code: "KeyD", key: "d" };
    const sprint = { code: "ShiftLeft", key: "Shift" };
    const roll = { code: "Space", key: " " };

    await play(view);

    expect(await view.evaluate(NEWS)).toBe("Fase 1: Campina do Orvalho");
    expect(await view.evaluate(NEXT)).toMatch(/^Rainha Maturi, perto da Lagoa: \d+ m$/);
    expect(await view.evaluate(`document.getElementById("way").hidden`)).toBe(false);
    expect(await view.evaluate(`document.querySelectorAll("#bosses li").length`)).toBe(5);
    expect(await view.evaluate(COUNT)).toBe("Primeiros passos, 1 de 7");
    expect(await view.evaluate(SHOWN)).toBe("step-walk");

    await hold(view, walk);
    await waitUntil(view, `${SHOWN} === "step-sprint"`);
    expect(await view.evaluate(HINT_IS_ON)).toBe(false);

    await hold(view, sprint);
    await waitUntil(view, `${SHOWN} === "step-hit" && ${HINT_IS_ON}`);
    await release(view, sprint);
    await release(view, walk);

    // Out of order: it is not asked again later.
    await hold(view, roll);
    await release(view, roll);

    expect(await view.evaluate(COUNT)).toBe("Primeiros passos, 3 de 7");
  },
  TEST_MS,
);

test(
  "who skips the first steps does not see them again, and still sees the goal",
  async () => {
    await using view = await openGame("Bia");

    await play(view);
    await view.evaluate(`document.getElementById("skip-steps").click()`);

    expect(await view.evaluate(STEPS_HIDDEN)).toBe(true);

    await view.navigate(pages.url.href);
    await waitUntil(view, IS_READY);
    await play(view);

    expect(await view.evaluate(STEPS_HIDDEN)).toBe(true);
    expect(await view.evaluate(NEWS)).toBe("Fase 1: Campina do Orvalho");
  },
  TEST_MS,
);

test(
  "the four free trees send to the altar, and who stands on its sun calls the last boss",
  async () => {
    await using view = await openGame("Davi");
    using fights = watchFights();

    await play(view);
    fights.freeTrees();
    await waitUntil(view, `${TITLE} === "Suba no sol do altar"`);

    expect(await view.evaluate(NEXT)).toMatch(/^Sol do altar, na Roda de Pedra: \d+ m$/);

    fights.moveTo("player-1", "stoneCircle");
    await waitUntil(view, `${NEXT}.startsWith("Fique no sol")`);
    await waitUntil(view, `${TITLE} === "Cajuzão está acordando"`);
    await waitUntil(view, `${TITLE} === "Fase 1: derrote o Cajuzão"`);
  },
  TEST_MS,
);

const SIZES = [
  [320, 640, true],
  [390, 844, true],
  [740, 360, true],
  [768, 1024, true],
  [600, 800, false],
  [768, 1024, false],
  [1280, 720, false],
  [844, 390, false],
] as const;

test(
  "in every size, no step covers another part of the screen or leaves the window",
  async () => {
    await using view = await openWithDrinks("Caio");

    await play(view);

    for (const [width, height, isTouch] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.cdp("Emulation.setTouchEmulationEnabled", { enabled: isTouch, maxTouchPoints: 1 });
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const problems = await view.evaluate(`(() => {
        const names = ["hero", "goal", "map", "moves", "first-steps", "drink", "sprint"];
        const steps = [...document.querySelectorAll("#steps p")];
        const found = steps.flatMap((step) => {
          steps.forEach((other) => (other.hidden = other !== step));

          const parts = names.map((id) => ({ id, box: document.getElementById(id).getBoundingClientRect() }));
          const isOver = ({ box: one }, { box: other }) =>
            one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;
          const over = parts.flatMap((one, place) =>
            parts.slice(place + 1).filter((other) => other.id !== "drink" || one.id !== "moves").filter((other) => isOver(one, other)).map(({ id }) => one.id + " / " + id),
          );
          const outside = parts
            .filter(({ box }) => box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight)
            .map(({ id }) => id + " outside");

          return [...over, ...outside].map((problem) => step.id + ": " + problem);
        });

        return { size: [innerWidth, innerHeight], isTouch: matchMedia("(pointer: coarse)").matches, found };
      })()`);

      expect(problems).toEqual({ size: [width, height], isTouch, found: [] });
    }
  },
  TEST_MS,
);

test.each([
  ["swordswoman", "Duda", 7],
  ["leafSwordsman", "Beto", 8],
  ["stormRunner", "Rita", 8],
] as const)(
  "in every size, each skill for %s has room for a finger and covers no other",
  async (hero, name, count) => {
    await using view = await openWithDrinks(name);

    await view.evaluate(`document.getElementById("hero-${hero}").click()`);

    await play(view);

    for (const [width, height, isTouch] of SIZES) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.cdp("Emulation.setTouchEmulationEnabled", { enabled: isTouch, maxTouchPoints: 1 });
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const problems = await view.evaluate(`(() => {
        const skills = [...document.querySelectorAll("#moves > .skill:not([hidden])")].map((skill) => {
          const { left, top, width } = skill.getBoundingClientRect();

          return { id: skill.id, x: left + width / 2, y: top + width / 2, radius: width / 2 };
        });
        const over = skills.flatMap((one, place) =>
          skills
            .slice(place + 1)
            .filter((other) => Math.hypot(one.x - other.x, one.y - other.y) < one.radius + other.radius)
            .map(({ id }) => one.id + " / " + id),
        );

        return {
          size: [innerWidth, innerHeight],
          count: skills.length,
          over,
          small: skills.filter(({ radius }) => radius < 22).map(({ id }) => id),
        };
      })()`);

      expect(problems).toEqual({
        size: [width, height],
        count,
        over: [],
        small: [],
      });
    }
  },
  TEST_MS,
);
