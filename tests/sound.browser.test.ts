import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { openAs } from "./test-game";
import { click, press } from "./test-view";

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

/** Writes down the file of each sound that starts, and how loud the last volumes were asked to be. */
const LISTEN = `(() => {
  const files = new WeakMap();
  const send = XMLHttpRequest.prototype.send;
  const decode = BaseAudioContext.prototype.decodeAudioData;
  const start = AudioBufferSourceNode.prototype.start;

  window.heard = [];
  window.loops = {};
  window.ready = [];
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", () => {
      if (this.response instanceof ArrayBuffer) {
        files.set(this.response, this.responseURL.split("/").at(-1));
      }
    }, { capture: true, once: true });
    send.apply(this, args);
  };
  BaseAudioContext.prototype.decodeAudioData = async function (bytes) {
    const buffer = await decode.call(this, bytes);
    const name = files.get(bytes);

    files.set(buffer, name);
    window.ready.push(name);

    return buffer;
  };
  AudioBufferSourceNode.prototype.start = function (...when) {
    const file = files.get(this.buffer);
    if (file !== undefined) {
      window.heard.push(file);
      if (this.loop) window.loops[file.split("-")[0]] = [this.loopStart, this.loopEnd];
    }
    start.apply(this, when);
  };
})()`;

const IS_READY = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;

function wasHeard(name: string): string {
  return `window.heard.some((file) => file.startsWith("${name}-"))`;
}

test(
  "the music, the buttons and the moves are heard, and the volumes stay in the account",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Ana", width: 480, height: 270, script: LISTEN, isReady: IS_READY },
    );

    await press(view, "a", 65, "a"); // the browser gives the sound only after a person touches the page
    await waitUntil(view, wasHeard("music-theme"));
    expect(await view.evaluate("window.loops.music")).toEqual([1, 62.08]);
    await waitUntil(
      view,
      `["press-", "swing-"].every((name) => ready.some((file) => file.startsWith(name)))`,
    );
    await view.evaluate(click("play-alone"));
    await waitUntil(view, wasHeard("press"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);
    await waitUntil(view, wasHeard("farm"));
    expect(await view.evaluate("window.loops.farm")).toEqual([1, 21]);

    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyJ", key: "j" });
    await waitUntil(view, wasHeard("swing"));
    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyJ", key: "j" });

    await press(view, "Escape", 27);
    await view.evaluate(click("open-settings"));
    await view.evaluate(click("tab-sound"));
    await view.evaluate(`document.getElementById("setting-music").focus()`);
    await press(view, "Home", 36);

    expect(await view.evaluate(`document.getElementById("setting-music-value").innerText`)).toBe(
      "0%",
    );
    expect(await view.evaluate(`document.getElementById("setting-sound").value`)).toBe("80");

    await view.reload();
    await waitUntil(view, `${IS_READY} && document.getElementById("setting-music").value === "0"`);
  },
  TEST_MS,
);

test(
  "a browser without sound still opens the game",
  async () => {
    await using view = await openAs(
      { pages, game },
      {
        name: "Bia",
        width: 480,
        height: 270,
        script: "delete window.AudioContext",
        isReady: IS_READY,
      },
    );

    await view.evaluate(click("play-alone"));
    await waitUntil(view, `document.getElementById("here").textContent !== ""`);

    expect(await view.evaluate(`document.getElementById("status").textContent`)).toBe("");
  },
  TEST_MS,
);
