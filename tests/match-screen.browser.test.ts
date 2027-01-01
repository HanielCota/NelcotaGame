import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import {
  createMatch,
  DUMMY_STRIKE,
  FULL_HEALTH,
  headingTo,
  mostHealthOf,
  PLACES,
  pointAhead,
} from "../packages/game/src/game";
import { findPixel } from "./test-camera";
import { watchFights } from "./test-fight";
import { openAs } from "./test-game";

const TEST_MS = 90_000; // more than a page may take to open, so the test says what was missing

/** Small, because without a graphics card each picture takes long. */
const WIDTH = 480;
const HEIGHT = 270;

const pages = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});
const game = startTestServer({ address: "http://localhost:4181" });

/** As fast as the page of the same test, which needs a long fight. */
const fastGame = startTestServer({
  address: "http://localhost:4181",
  readClock: () => performance.now() * 6,
});

afterAll(async () => {
  await Promise.all([pages.stop(true), game.stop(), fastGame.stop()]);
});

/** A frame of the page may count up to a tenth of a second, so this one goes as fast as it can. */
const FAST_CLOCK = `(() => {
  const ask = window.requestAnimationFrame.bind(window);
  let now = 0;

  window.requestAnimationFrame = (draw) => ask(() => draw((now += 100)));
})()`;

/**
 * The bar empties after over 200 frames, which take more than a minute to paint without a graphics
 * card. The game and the HUD go on, and only the 3D picture stays empty.
 */
const WITHOUT_PICTURE = `for (const draw of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
  WebGL2RenderingContext.prototype[draw] = () => {};
}`;

const HEALTH = `Number(document.getElementById("health").getAttribute("aria-valuenow"))`;
const SPENT_SUNS = `document.querySelectorAll("#hope [data-spent]").length`;
const DOWN_TEXT = `document.getElementById("down-text").textContent`;

const IS_READY = `document.getElementById("status").textContent === "" && document.getElementById("play").ariaDisabled === "false"`;

async function play(view: Bun.WebView): Promise<Bun.WebView> {
  await view.evaluate(`document.getElementById("play-alone").click()`);
  await waitUntil(view, `document.getElementById("here").textContent !== ""`);

  return view;
}

async function openGame(width: number, height: number): Promise<Bun.WebView> {
  return await play(
    await openAs({ pages, game }, { name: "Ana", width, height, isReady: IS_READY }),
  );
}

const CANVAS = `document.querySelector("#game canvas")`;
const LOSE_PICTURE = `${CANVAS}.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext()`;

/** Read in the same frame as the game, before the browser clears the WebGL buffer. */
const GREEN_OF_CORNER = `new Promise((resolve) => requestAnimationFrame(() => {
  const picture = document.createElement("canvas").getContext("2d");

  picture.drawImage(${CANVAS}, 0, 0, 1, 1);
  resolve(picture.getImageData(0, 0, 1, 1).data[1]);
}))`;

/** WebGL lets the test lose a real context without taking down the graphics of the browser. */
async function openWebGL(name: string): Promise<Bun.WebView> {
  return await openAs(
    { pages, game },
    {
      name,
      width: WIDTH,
      height: HEIGHT,
      isReady: IS_READY,
      script: 'Object.defineProperty(navigator, "gpu", { value: undefined })',
    },
  );
}

async function losePicture(view: Bun.WebView): Promise<void> {
  await view.evaluate(`(() => { window.lostCanvas = ${CANVAS}; ${LOSE_PICTURE}; })()`);
  await waitUntil(view, `${CANVAS} !== null && ${CANVAS} !== window.lostCanvas`);
}

test(
  "a picture lost before the match does not leave the match without the world",
  async () => {
    await using view = await openWebGL("Lia");

    await losePicture(view);
    await waitUntil(view, `!document.getElementById("graphics").open`);
    await play(view);

    expect(await view.evaluate(GREEN_OF_CORNER)).toBeGreaterThan(0);
  },
  TEST_MS,
);

test(
  "losing the picture keeps the match and draws again, with a way out if the replacement fails",
  async () => {
    await using view = await openWebGL("Rosa");

    await play(view);
    await view.evaluate("window.matchSocket = window.lastSocket");
    await losePicture(view);

    expect(await view.evaluate("window.lastSocket === window.matchSocket")).toBe(true);
    expect(await view.evaluate(`document.querySelectorAll("#game canvas").length`)).toBe(1);
    expect(await view.evaluate(`document.getElementById("hud").hidden`)).toBe(false);
    expect(await view.evaluate(GREEN_OF_CORNER)).toBeGreaterThan(0);

    await view.evaluate(LOSE_PICTURE);
    await waitUntil(view, `document.getElementById("graphics-reload").getClientRects().length > 0`);

    expect(await view.evaluate(`document.getElementById("graphics").matches(":modal")`)).toBe(true);
  },
  TEST_MS,
);

async function openFastGame(): Promise<Bun.WebView> {
  return await play(
    await openAs(
      { pages, game: fastGame },
      {
        name: "Bia",
        width: WIDTH,
        height: HEIGHT,
        script: `${FAST_CLOCK};\n${WITHOUT_PICTURE}`,
        isReady: IS_READY,
      },
    ),
  );
}

/** The pixel of a point between who has just arrived at the ranch and the dummy that strikes. */
function findWayToStriker(width: number, height: number): { x: number; y: number } {
  const striker = createMatch()
    .readSurroundings()
    .dummies.find(({ kind }) => kind === "striker");

  if (striker === undefined) {
    throw new Error("The ranch has no dummy that strikes.");
  }

  const place = pointAhead(PLACES.ranch, headingTo(PLACES.ranch, striker), 2);

  return findPixel({ width, height, from: PLACES.ranch }, place);
}

async function press(view: Bun.WebView, key: Record<string, string | number>): Promise<void> {
  await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...key });
  await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...key });
}

/** Dashes to the dummy that strikes, and stays there until the health is over. */
async function fallBesideStriker(view: Bun.WebView): Promise<void> {
  const { x, y } = findWayToStriker(WIDTH, HEIGHT);

  // Straight to the game, because in a window this small the skills cover that point.
  await view.evaluate(`void document.getElementById("game").dispatchEvent(
    new PointerEvent("pointermove", { pointerType: "mouse", clientX: ${x}, clientY: ${y} }),
  )`);
  await press(view, { code: "KeyQ", key: "q" });
  await waitUntil(view, `${HEALTH} < ${FULL_HEALTH}`);

  expect(await view.evaluate(HEALTH)).toBe(FULL_HEALTH - DUMMY_STRIKE.damage);

  await waitUntil(view, `${DOWN_TEXT} !== ""`);
}

test(
  "the blows empty the bar, and who plays alone is born again with a part of it lost",
  async () => {
    await using view = await openFastGame();

    await waitUntil(view, `${HEALTH} === ${FULL_HEALTH}`);
    await fallBesideStriker(view);

    expect(await view.evaluate(HEALTH)).toBe(0);

    // The words come when the fall ends, a moment after the last of the health.
    await waitUntil(view, `${DOWN_TEXT}.includes("Você levanta com 90 de vida")`);

    await waitUntil(view, `${DOWN_TEXT} === ""`);

    expect(await view.evaluate(HEALTH)).toBe(
      mostHealthOf({ hero: "swordswoman", rebirths: 1, sapped: 0 }),
    );
    // The page stands up at once, and the server says a moment later how many are left.
    await waitUntil(view, `${SPENT_SUNS} === 1`);
  },
  TEST_MS,
);

test.each([
  [320, 640],
  [768, 1024],
  [1280, 720],
])(
  "no part of the HUD covers another one or leaves a window of %d by %d",
  async (width, height) => {
    await using view = await openGame(width, height);
    const problems = await view.evaluate(`(() => {
      // As in a fight.
      document.getElementById("target").hidden = false;
      document.getElementById("combo").hidden = false;
      document.getElementById("combo-hits").textContent = "128";

      const parts = ["hero", "target", "combo", "map", "moves", "first-steps", "menu-button"].map((id) => {
        const { left, right, top, bottom } = document.getElementById(id).getBoundingClientRect();

        return { id, left, right, top, bottom };
      });
      const isOver = (one, other) =>
        one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;

      return {
        over: parts.flatMap((one, place) =>
          parts.slice(place + 1).filter((other) => isOver(one, other)).map(({ id }) => one.id + " " + id),
        ),
        outside: parts
          .filter(({ left, right, top, bottom }) => left < 0 || right > innerWidth || top < 0 || bottom > innerHeight)
          .map(({ id }) => id),
      };
    })()`);

    expect(problems).toEqual({ over: [], outside: [] });
  },
  TEST_MS,
);

test(
  "with a mouse, the health and the skills stay in opposite corners and leave the middle free",
  async () => {
    await using view = await openGame(1280, 720);

    for (const [width, height] of [
      [761, 600],
      [1024, 700],
      [1920, 1080],
    ] as const) {
      // One size after the other, in the same window.
      // eslint-disable-next-line no-await-in-loop -- the reason above
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the reason above
      const place = await view.evaluate(`(() => {
        const boxOf = (id) => document.getElementById(id).getBoundingClientRect();
        const hero = boxOf("hero");
        const moves = boxOf("moves");

        return {
          size: [innerWidth, innerHeight],
          isHeroAtLeft: hero.left >= 0 && hero.left <= 20,
          isHeroWide: hero.width >= 280,
          areSkillsAtRight: moves.right <= innerWidth && moves.right >= innerWidth - 20,
          isApart: hero.right + 20 <= moves.left,
          isLevel: Math.abs(hero.bottom - boxOf("dash").bottom) <= 1,
        };
      })()`);

      expect(place).toEqual({
        size: [width, height],
        isHeroAtLeft: true,
        isHeroWide: true,
        areSkillsAtRight: true,
        isApart: true,
        isLevel: true,
      });
    }
  },
  TEST_MS,
);

test(
  "the plate of the map tells the place, and nothing there or in the address travels",
  async () => {
    using fights = watchFights();
    await using view = await openGame(WIDTH, HEIGHT);
    const here = `document.getElementById("here").textContent`;

    await waitUntil(view, `${here} === "Rancho"`);
    await view.evaluate(`document.getElementById("place").click()`);
    await view.evaluate(`void (location.hash = "#pedreira")`);
    await Bun.sleep(500);

    expect(await view.evaluate(here)).toBe("Rancho");

    fights.moveTo("player-1", "lagoon");
    await waitUntil(view, `${here} === "Lagoa"`);
  },
  TEST_MS,
);

test(
  "M opens the whole map, which clears where people go, and M or Esc closes it",
  async () => {
    using fights = watchFights();
    await using view = await openGame(WIDTH, HEIGHT);
    const isOpen = `document.getElementById("world-map").matches(":popover-open")`;
    const explored = `parseInt(document.getElementById("explored").textContent)`;
    const names = `[...document.querySelectorAll("#map-names li:not([hidden])")].map((name) => name.textContent)`;
    const map = { code: "KeyM", key: "m" };

    await waitUntil(view, `${explored} > 0`);

    expect(await view.evaluate(names)).toEqual(["Rancho"]);

    const atStart = await view.evaluate(explored);

    await press(view, map);

    expect(await view.evaluate(isOpen)).toBe(true);

    fights.moveTo("player-1", "lagoon");
    await waitUntil(view, `${explored} > ${String(atStart)}`);

    expect(await view.evaluate(names)).toEqual(["Rancho", "Lagoa"]);

    await press(view, map);

    expect(await view.evaluate(isOpen)).toBe(false);

    await press(view, map);
    await press(view, { code: "Escape", key: "Escape", windowsVirtualKeyCode: 27 });

    expect(await view.evaluate(isOpen)).toBe(false);
    expect(await view.evaluate(`document.getElementById("menu").open`)).toBe(false);
  },
  TEST_MS,
);

/** The pixel of the middle of a dummy that does nothing, for who has just arrived at the ranch. */
function findStraw(width: number, height: number): { x: number; y: number } {
  const straw = createMatch()
    .readSurroundings()
    .dummies.find(({ kind }) => kind === "straw");

  if (straw === undefined) {
    throw new Error("The ranch has no dummy of straw.");
  }

  return findPixel({ width, height, from: PLACES.ranch }, straw, 0.85);
}

test(
  "hits in a row show the combo, which goes away after a pause",
  async () => {
    await using view = await openFastGame();
    const { x, y } = findStraw(WIDTH, HEIGHT);
    const combo = `document.getElementById("combo")`;
    const attack = { code: "KeyJ", key: "j" };

    // The first steps take the place of the combo in a window this small.
    await view.evaluate(`document.getElementById("skip-steps").click()`);

    expect(await view.evaluate(`${combo}.hidden`)).toBe(true);

    // Straight to the game, because in a window this small the skills cover that point.
    await view.evaluate(`void document.getElementById("game").dispatchEvent(
      new PointerEvent("pointermove", { pointerType: "mouse", clientX: ${x}, clientY: ${y} }),
    )`);
    await press(view, { code: "KeyQ", key: "q" });
    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...attack });
    await waitUntil(view, `${combo}.checkVisibility()`);

    expect(
      await view.evaluate(`Number(document.getElementById("combo-hits").textContent)`),
    ).toBeGreaterThanOrEqual(2);

    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...attack });
    await waitUntil(view, `!${combo}.checkVisibility()`);
  },
  TEST_MS,
);

/** The middle of the mark around who the aim is locked on, or null without one. */
const LOCK_MARK = `(() => {
  const mark = document.getElementById("lock-mark");
  const { left, top, width, height } = mark.getBoundingClientRect();

  return mark.hidden ? null : { x: left + width / 2, y: top + height / 2 };
})()`;

test(
  "the middle button locks the aim on a foe while the mouse goes away, and pressed again lets go",
  async () => {
    await using view = await openGame(1280, 720);
    const { x, y } = findStraw(1280, 720);
    const middle = { button: "middle", clickCount: 1 };
    const pressMiddle = async (): Promise<void> => {
      await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
      await view.cdp("Input.dispatchMouseEvent", {
        type: "mousePressed",
        x,
        y,
        buttons: 4,
        ...middle,
      });
      await view.cdp("Input.dispatchMouseEvent", {
        type: "mouseReleased",
        x,
        y,
        buttons: 0,
        ...middle,
      });
    };

    // A smaller HUD does not take the mark away from the body.
    await view.evaluate(`document.documentElement.style.setProperty("--hud-size", "0.6")`);

    expect(await view.evaluate(LOCK_MARK)).toBeNull();

    await pressMiddle();
    await waitUntil(view, `${LOCK_MARK} !== null`);
    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x: 640, y: 200 });

    expect(await view.evaluate(`document.getElementById("game").dataset.aim`)).not.toBe("free");
    expect(
      await view.evaluate(`Math.hypot(${LOCK_MARK}.x - ${x}, ${LOCK_MARK}.y - ${y}) < 12`),
    ).toBe(true);

    await pressMiddle();
    await waitUntil(view, `${LOCK_MARK} === null`);
  },
  TEST_MS,
);
