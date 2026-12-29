import { afterAll, expect, test } from "bun:test";

import { createMatch, floorHeightAt, PLACES } from "@nelcota/game";
import { Vector3 } from "three";

import { GameCamera } from "../scene/view/camera";
import page from "./index.html";
import { signInView } from "./room/test-account";
import { waitUntil } from "./wait-until";

const TEST_MS = 40_000;

const server = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});

afterAll(async () => {
  await server.stop(true);
});

/** The pixel where the first training dummy is, for who has just arrived at the ranch. */
function findDummyPixel(width: number, height: number): { x: number; y: number } {
  const [dummy] = createMatch().readSurroundings().dummies;

  if (dummy === undefined) {
    throw new Error("The ranch has no dummies.");
  }

  const camera = new GameCamera();

  camera.lens.aspect = width / height;
  camera.lens.updateProjectionMatrix();
  camera.jumpTo(PLACES.ranch);
  camera.update(0);
  camera.lens.updateMatrixWorld();

  const spot = new Vector3(dummy.x, floorHeightAt(dummy) + 0.8, dummy.z).project(camera.lens);

  return { x: ((spot.x + 1) / 2) * width, y: ((1 - spot.y) / 2) * height };
}

const CURSOR = `getComputedStyle(document.getElementById("game")).cursor`;

test(
  "the sword is dark over a far dummy, bright when it gets near, and gone over a link",
  async () => {
    await using view = new Bun.WebView({ backend: { type: "chrome", url: false } });

    await view.navigate("about:blank");
    await view.resize(1280, 720);
    await signInView(view);
    await view.navigate(server.url.href);
    await waitUntil(
      view,
      `document.querySelector("#game canvas") !== null && document.getElementById("status").textContent === ""`,
    );
    await view.evaluate(`document.getElementById("play").click()`);

    const arrow = await view.evaluate(CURSOR);
    const mouse = findDummyPixel(1280, 720);

    await view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", ...mouse });
    await waitUntil(view, `document.getElementById("game").dataset.aim === "far"`);

    const dark = await view.evaluate(CURSOR);

    // The mouse stays still. She walks, and the page keeps the cursor of the moment she gets near.
    await view.evaluate(`void (
      new MutationObserver(() => {
        const game = document.getElementById("game");

        if (game.dataset.aim === "near") {
          globalThis.nearCursor = ${CURSOR};
        }
      }).observe(document.getElementById("game"), { attributeFilter: ["data-aim"] }),
      window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyA" }))
    )`);
    await waitUntil(view, `globalThis.nearCursor !== undefined`);
    await view.evaluate(`void window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyA" }))`);

    const bright = await view.evaluate("nearCursor");

    expect(new Set([arrow, dark, bright]).size).toBe(3);
    expect(bright).toMatch(/^url\(.+\) 1 1, crosshair$/);

    const link = `document.querySelector("#places a").getBoundingClientRect()`;

    await view.cdp("Input.dispatchMouseEvent", {
      type: "mouseMoved",
      x: Number(await view.evaluate(`${link}.x`)) + 20,
      y: Number(await view.evaluate(`${link}.y`)) + 20,
    });
    await waitUntil(view, `document.getElementById("game").dataset.aim === "free"`);

    expect(await view.evaluate(CURSOR)).toBe(arrow);
  },
  TEST_MS,
);
