import { afterAll, expect, test } from "bun:test";

import {
  createMatch,
  DUMMY_STRIKE,
  floorHeightAt,
  FULL_HEALTH,
  headingTo,
  PLACES,
  pointAhead,
} from "@nelcota/game";
import { Vector3 } from "three";

import { GameCamera } from "../scene/view/camera";
import page from "./index.html";
import { SIGNED_IN } from "./room/test-account";
import { openPage, waitUntil } from "./test-page";

const TEST_MS = 90_000; // more than a page may take to open, so the test says what was missing

/** Small, because without a graphics card each picture takes long. */
const WIDTH = 480;
const HEIGHT = 270;

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});

afterAll(async () => {
  await server.stop(true);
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
const IS_FALLEN = `document.getElementById("fallen").open`;

async function openGame(width: number, height: number, script = ""): Promise<Bun.WebView> {
  const view = await openPage(server.url.href, {
    width,
    height,
    script: `${SIGNED_IN};\n${FAST_CLOCK};\n${script}`,
    isReady: `document.querySelector("#game canvas") !== null && document.getElementById("status").textContent === ""`,
  });

  await view.evaluate(`document.getElementById("play").click()`);

  return view;
}

/** The pixel of a point between who has just arrived at the ranch and the dummy that strikes. */
function findWayToStriker(width: number, height: number): { x: number; y: number } {
  const striker = createMatch()
    .readSurroundings()
    .dummies.find(({ kind }) => kind === "striker");

  if (striker === undefined) {
    throw new Error("The ranch has no dummy that strikes.");
  }

  const camera = new GameCamera();
  const place = pointAhead(PLACES.ranch, headingTo(PLACES.ranch, striker), 2);

  camera.lens.aspect = width / height;
  camera.lens.updateProjectionMatrix();
  camera.jumpTo(PLACES.ranch);
  camera.update(0);
  camera.lens.updateMatrixWorld();

  const spot = new Vector3(place.x, floorHeightAt(PLACES.ranch), place.z).project(camera.lens);

  return { x: ((spot.x + 1) / 2) * width, y: ((1 - spot.y) / 2) * height };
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

  await waitUntil(view, IS_FALLEN);
}

test(
  "the blows empty the bar, and the button of who fell brings everything back",
  async () => {
    await using view = await openGame(WIDTH, HEIGHT, WITHOUT_PICTURE);

    await waitUntil(view, `${HEALTH} === ${FULL_HEALTH}`);
    await fallBesideStriker(view);

    expect(await view.evaluate(HEALTH)).toBe(0);

    await press(view, { code: "Enter", key: "Enter", text: "\r", windowsVirtualKeyCode: 13 });
    await waitUntil(view, `!${IS_FALLEN}`);

    expect(await view.evaluate(HEALTH)).toBe(FULL_HEALTH);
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
      document.getElementById("target").hidden = false; // as in a fight

      const parts = ["hero", "target", "map", "moves", "first-steps", "menu-button"].map((id) => {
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
  "the plate of the map tells the place, and its list travels and closes",
  async () => {
    await using view = await openGame(WIDTH, HEIGHT);
    const isListOpen = `document.getElementById("places").matches(":popover-open")`;
    const here = `document.getElementById("here").textContent`;

    await waitUntil(view, `${here} === "Rancho"`);
    await view.evaluate(`document.querySelector("[popovertarget=places]").click()`);

    expect(await view.evaluate(isListOpen)).toBe(true);

    await view.evaluate(`document.querySelector('#places a[href="#lagoa"]').click()`);
    await waitUntil(view, `${here} === "Lagoa"`);

    expect(await view.evaluate(isListOpen)).toBe(false);
  },
  TEST_MS,
);

test(
  "M opens the whole map, which clears where people go, and M or Esc closes it",
  async () => {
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

    await view.evaluate(`document.querySelector('#places a[href="#lagoa"]').click()`);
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
