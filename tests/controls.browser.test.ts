import { afterEach, expect, test } from "bun:test";

import { buttonId } from "../apps/web/src/hud/page";
import { WANTS as COMMANDS } from "../packages/game/src/game";

const TEST_MS = 20_000;
let server: ReturnType<typeof Bun.serve> | undefined;

afterEach(async () => {
  await server?.stop(true);
});

const BOX = `document.getElementById("box")`;

const PAGE = `<!doctype html>
  <body style="margin: 0">
    <div id="box" style="height: 400px"></div>
    <div id="stick" hidden></div>
    <button id="wings" aria-pressed="false">wings</button>
    ${COMMANDS.map((want) => `<button id="${buttonId(want)}" data-want="${want}">${want}</button>`).join("")}
  </body>`;

/** Opens an empty page that has a box to drag and the functions of one of our files. */
async function openWith(file: string): Promise<Bun.WebView> {
  const built = await Bun.build({
    entrypoints: [Bun.fileURLToPath(new URL(file, import.meta.url))],
    target: "browser",
  });
  const code = await built.outputs[0]?.text();

  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    routes: {
      "/": new Response(PAGE, { headers: { "content-type": "text/html" } }),
      "/file.js": new Response(code, { headers: { "content-type": "text/javascript" } }),
    },
  });

  const view = new Bun.WebView({ backend: { type: "chrome", url: false } });

  await view.navigate(server.url.href);
  await view.evaluate(`import("/file.js").then((file) => { globalThis.file = file; })`);

  return view;
}

/** Sends to the box what a mouse or a finger does. */
function point(event: string, details: string): string {
  return `${BOX}.dispatchEvent(new PointerEvent("${event}", { bubbles: true, pointerId: 1, isPrimary: true, ${details} }))`;
}

const CONTROLS = "../apps/web/src/input/controls.ts";

const LISTEN = `void (
  ${BOX}.setPointerCapture = () => {},
  globalThis.controls = file.listenToControls({
    box: ${BOX},
    stick: document.getElementById("stick"),
    wings: document.getElementById("wings"),
    onMenu: () => (globalThis.menus = (globalThis.menus ?? 0) + 1),
    onMap: () => {},
    onChat: () => (globalThis.chats = (globalThis.chats ?? 0) + 1),
    findButton: (want) => document.querySelector('[data-want="' + want + '"]'),
  })
)`;

function press(event: "keydown" | "keyup", details: string): string {
  return `window.dispatchEvent(new KeyboardEvent("${event}", { ${details} }))`;
}

const WALK = "controls.readWalk()";
const WANTS = "controls.takeWants()";
const SPRINTING = "controls.isSprinting()";
const AIMED = "controls.readAimedSkill()";
const LOCK = "controls.takeLock()";
const STILL = { right: 0, down: 0 };

test(
  "the stick appears where a finger holds the ground, and the mouse is left free",
  async () => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(point("pointerdown", `pointerType: "mouse", clientX: 100, clientY: 100`));
    await view.evaluate(point("pointermove", "clientX: 300, clientY: 100"));

    expect(await view.evaluate(WALK)).toEqual(STILL);

    await view.evaluate(point("pointerdown", `pointerType: "touch", clientX: 100, clientY: 100`));

    expect(await view.evaluate(`document.getElementById("stick").hidden`)).toBe(false);

    await view.evaluate(point("pointermove", "clientX: 400, clientY: 100"));

    expect(await view.evaluate(WALK)).toEqual({ right: 1, down: 0 });

    await view.evaluate(
      point("pointerdown", 'pointerId: 2, pointerType: "touch", clientX: 20, clientY: 20'),
    );
    await view.evaluate(
      point("pointermove", 'pointerId: 2, pointerType: "touch", clientX: 20, clientY: 90'),
    );

    expect(await view.evaluate(WALK)).toEqual({ right: 1, down: 0 });

    await view.evaluate(point("pointermove", 'pointerType: "touch", clientX: 100, clientY: 72'));

    expect(await view.evaluate(WALK)).toEqual({ right: 0, down: -0.5 });

    await view.evaluate(point("lostpointercapture", ""));

    expect(await view.evaluate(WALK)).toEqual(STILL);
    expect(await view.evaluate(`document.getElementById("stick").hidden`)).toBe(true);
  },
  TEST_MS,
);

test(
  "the letters that somebody writes are not moves, and what was held before is still let go",
  async () => {
    await using view = await openWith(CONTROLS);
    const write = (event: string, details: string): string =>
      `document.getElementById("field").dispatchEvent(new KeyboardEvent("${event}", { bubbles: true, cancelable: true, ${details} }))`;

    await view.evaluate(LISTEN);
    await view.evaluate(`document.body.insertAdjacentHTML("beforeend", '<input id="field">')`);
    await view.evaluate(press("keydown", `code: "KeyC"`));
    await view.evaluate(press("keydown", `code: "KeyD"`));

    expect(await view.evaluate("globalThis.chats")).toBe(1);

    for (const code of ["KeyC", "KeyW", "KeyF", "Space", "Escape"]) {
      // eslint-disable-next-line no-await-in-loop -- a person presses one key after the other
      expect(await view.evaluate(write("keydown", `code: "${code}"`))).toBe(true);
    }

    expect(await view.evaluate("globalThis.chats")).toBe(1);
    expect(await view.evaluate("globalThis.menus ?? 0")).toBe(0);
    expect(await view.evaluate(WANTS)).toEqual([]);
    expect(await view.evaluate(WALK)).toEqual({ right: 1, down: 0 });

    await view.evaluate(write("keyup", `code: "KeyD"`));

    expect(await view.evaluate(WALK)).toEqual(STILL);
  },
  TEST_MS,
);

test(
  "one touch opens the wings and another one closes them, and so does another hero",
  async () => {
    await using view = await openWith(CONTROLS);
    const wings = `document.getElementById("wings")`;
    const touch = `${wings}.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch" }))`;

    await view.evaluate(LISTEN);
    await view.evaluate(touch);

    expect(await view.evaluate(SPRINTING)).toBe(true);
    expect(await view.evaluate(`${wings}.ariaPressed`)).toBe("true");

    await view.evaluate(touch);

    expect(await view.evaluate(SPRINTING)).toBe(false);

    await view.evaluate(touch);
    await view.evaluate(`controls.playWith("swordswoman")`);

    expect(await view.evaluate(SPRINTING)).toBe(false);
  },
  TEST_MS,
);

test(
  "two keys are not faster than one, and leaving the window releases them",
  async () => {
    await using view = await openWith(CONTROLS);
    const speed = `Math.hypot(${WALK}.right, ${WALK}.down)`;

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "KeyW"`));
    await view.evaluate(press("keydown", `code: "KeyD"`));

    expect(await view.evaluate(speed)).toBeCloseTo(1);

    await view.evaluate(`window.dispatchEvent(new Event("blur"))`);

    expect(await view.evaluate(WALK)).toEqual(STILL);
  },
  TEST_MS,
);

test.each(["ShiftLeft", "ShiftRight"])(
  "%s sprints while it is held, and rolls nobody",
  async (code) => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "${code}", shiftKey: true`));

    expect(await view.evaluate(SPRINTING)).toBe(true);
    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(press("keyup", `code: "${code}"`));

    expect(await view.evaluate(SPRINTING)).toBe(false);
  },
  TEST_MS,
);

test(
  "leaving the window ends the sprint",
  async () => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "ShiftLeft", shiftKey: true`));
    await view.evaluate(`window.dispatchEvent(new Event("blur"))`);

    expect(await view.evaluate(SPRINTING)).toBe(false);
  },
  TEST_MS,
);

test(
  "each press dodges once, and a shortcut of the browser does nothing",
  async () => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "Space"`));
    await view.evaluate(press("keydown", `code: "Space", repeat: true`));

    expect(await view.evaluate(WANTS)).toEqual(["dodge"]);
    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(press("keydown", `code: "Space", repeat: true`));
    await view.evaluate(press("keydown", `code: "KeyS", ctrlKey: true`));

    expect(await view.evaluate(WANTS)).toEqual([]);
    expect(await view.evaluate(WALK)).toEqual(STILL);

    await view.evaluate(
      `document.getElementById("dodge").dispatchEvent(new PointerEvent("pointerdown"))`,
    );

    expect(await view.evaluate(WANTS)).toEqual(["dodge"]);

    await view.evaluate(`document.getElementById("dodge").click()`);

    expect(await view.evaluate(WANTS)).toEqual(["dodge"]);
  },
  TEST_MS,
);

test(
  "the attack goes on while something holds it, and every skill has its key",
  async () => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "KeyJ"`));

    expect(await view.evaluate(WANTS)).toEqual(["swing"]);
    expect(await view.evaluate(WANTS)).toEqual(["swing"]);

    await view.evaluate(press("keyup", `code: "KeyJ"`));

    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(
      `void ["KeyQ", "KeyE", "KeyR", "KeyL", "KeyF"].forEach((code) => (${press("keydown", "code")}, ${press("keyup", "code")}))`,
    );

    expect(await view.evaluate(WANTS)).toEqual(["dash", "parry", "skySword", "whirlwind", "drink"]);

    await view.evaluate(`document.getElementById("drink").click()`);

    expect(await view.evaluate(WANTS)).toEqual(["drink"]);

    await view.evaluate(`document.getElementById("form").click()`);

    expect(await view.evaluate(WANTS)).toEqual(["form"]);
  },
  TEST_MS,
);

test(
  "the mouse attacks with the left button and spins with the right one, also with both",
  async () => {
    await using view = await openWith(CONTROLS);
    const mouse = `pointerType: "mouse", clientX: 90, clientY: 60`;

    await view.evaluate(LISTEN);
    await view.evaluate(point("pointerdown", `${mouse}, buttons: 1`));

    expect(await view.evaluate(WANTS)).toEqual(["swing"]);
    expect(await view.evaluate("controls.readAim()")).toEqual({ x: 90, y: 60 });

    await view.evaluate(point("pointermove", `${mouse}, buttons: 3`));

    expect(await view.evaluate(WANTS)).toEqual(["swing"]);
    expect(await view.evaluate(AIMED)).toBe("whirlwind");

    await view.evaluate(point("pointerup", `${mouse}, buttons: 0`));

    expect(await view.evaluate(WANTS)).toEqual(["whirlwind"]);
    expect(await view.evaluate(AIMED)).toBeNull();

    await view.evaluate(point("pointerdown", `${mouse}, buttons: 2`));
    await view.evaluate(point("pointermove", `${mouse}, buttons: 3`));

    expect(await view.evaluate(AIMED)).toBeNull();

    await view.evaluate(point("pointerup", `${mouse}, buttons: 0`));

    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(press("keydown", `code: "KeyJ"`));

    expect(await view.evaluate("controls.readAim()")).toBeNull();
  },
  TEST_MS,
);

test(
  "a skill that is held shows its reach, and Escape or leaving its button gives up on it",
  async () => {
    await using view = await openWith(CONTROLS);
    const button = (event: string, more = ""): string =>
      `document.getElementById("dash").dispatchEvent(new PointerEvent("${event}", { ${more} }))`;

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "KeyQ"`));

    expect(await view.evaluate(AIMED)).toBe("dash");
    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(press("keydown", `code: "Escape"`));

    expect(await view.evaluate("globalThis.menus ?? 0")).toBe(0);

    await view.evaluate(press("keydown", `code: "Escape", repeat: true`));

    expect(await view.evaluate("globalThis.menus ?? 0")).toBe(0);

    await view.evaluate(press("keydown", `code: "Escape"`));

    expect(await view.evaluate("menus")).toBe(1);

    await view.evaluate(press("keyup", `code: "KeyQ"`));

    expect(await view.evaluate(AIMED)).toBeNull();
    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(button("pointerdown"));
    await view.evaluate(button("pointerleave"));

    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(button("pointerenter", `pointerType: "mouse"`));

    expect(await view.evaluate(AIMED)).toBe("dash");

    await view.evaluate(button("pointerdown"));
    await view.evaluate(button("pointerup"));

    expect(await view.evaluate(WANTS)).toEqual(["dash"]);
  },
  TEST_MS,
);

test(
  "a wheel that spins wildly moves the camera only a few steps at once",
  async () => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(`${BOX}.dispatchEvent(new WheelEvent("wheel", { deltaY: 100 }))`);

    expect(await view.evaluate("controls.takeZoom()")).toBe(1);

    await view.evaluate(`${BOX}.dispatchEvent(new WheelEvent("wheel", { deltaY: -90000 }))`);

    expect(await view.evaluate("controls.takeZoom()")).toBe(-3);
    expect(await view.evaluate("controls.takeZoom()")).toBe(0);
  },
  TEST_MS,
);

test(
  "the middle button asks once to lock the aim, also in the middle of an attack that goes on",
  async () => {
    await using view = await openWith(CONTROLS);
    const mouse = (event: string, buttons: number): string =>
      point(event, `pointerType: "mouse", clientX: 100, clientY: 100, buttons: ${buttons}`);

    await view.evaluate(LISTEN);
    await view.evaluate(mouse("pointerdown", 4));

    expect(await view.evaluate(LOCK)).toBe(true);
    expect(await view.evaluate(LOCK)).toBe(false);
    expect(await view.evaluate(WANTS)).toEqual([]);

    await view.evaluate(mouse("pointerup", 0));
    await view.evaluate(mouse("pointerdown", 1));
    await view.evaluate(mouse("pointermove", 5));

    expect(await view.evaluate(LOCK)).toBe(true);
    expect(await view.evaluate(WANTS)).toEqual(["swing"]);

    await view.evaluate(mouse("pointermove", 1));

    expect(await view.evaluate(LOCK)).toBe(false);
    expect(await view.evaluate(WANTS)).toEqual(["swing"]);
  },
  TEST_MS,
);

test(
  "the middle button does not scroll the page, and the others keep what they do",
  async () => {
    await using view = await openWith(CONTROLS);
    const isTaken = (button: number): string =>
      `!${BOX}.dispatchEvent(new MouseEvent("mousedown", { button: ${button}, cancelable: true }))`;

    await view.evaluate(LISTEN);

    expect(await view.evaluate(isTaken(1))).toBe(true);
    expect(await view.evaluate(isTaken(0))).toBe(false);
  },
  TEST_MS,
);

test(
  "T locks the aim once for each press, and a held one does not come and go",
  async () => {
    await using view = await openWith(CONTROLS);

    await view.evaluate(LISTEN);
    await view.evaluate(press("keydown", `code: "KeyT"`));

    expect(await view.evaluate(LOCK)).toBe(true);

    await view.evaluate(press("keydown", `code: "KeyT", repeat: true`));

    expect(await view.evaluate(LOCK)).toBe(false);
  },
  TEST_MS,
);
