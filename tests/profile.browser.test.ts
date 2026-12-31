import { afterAll, expect, test } from "bun:test";

import { signUp, startTestServer } from "../apps/server/src/accounts/test-accounts";
import { fillPurse } from "../apps/server/src/rooms/test-fighter";
import { TestPage } from "../apps/server/src/test-page";
import page from "../apps/web/src/app/index.html";
import { openPage, waitUntil } from "../apps/web/src/app/test-page";
import { PROFILE_PATH } from "../packages/protocol/src/protocol";
import { watchFights } from "./test-fight";
import { cookieOf, findGame, openAs, setCookie } from "./test-game";
import { click, textOf } from "./test-view";

const TEST_MS = 90_000;
const SPEED = 6; // the fight for the coins would take long

const pages = Bun.serve({
  port: 0,
  hostname: "127.0.0.1",
  development: false,
  routes: { "/": page },
});
const game = startTestServer({
  address: "http://localhost:4181",
  readClock: () => performance.now() * SPEED,
});

afterAll(async () => {
  await Promise.all([pages.stop(true), game.stop()]);
});

const SIZE = { width: 480, height: 640 };
const IS_READY = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;
const IS_PLAYING = `document.getElementById("lobby").hidden && ${textOf("here")} !== ""`;
const IN_BROWSER = `(async () => [
  localStorage.length, sessionStorage.length, document.cookie,
  (await indexedDB.databases()).length, (await caches.keys()).length,
])()`;
const NOTHING = [0, 0, "", 0, 0];
const CHOICES = `["hero-iceArcher", "setting-shake", "setting-numbers", "quality-medium"]
  .map((id) => document.getElementById(id).checked)`;

test(
  "the coins that somebody won are in the room and in the match, and new ones are counted",
  async () => {
    using fights = watchFights();

    const ana = await signUp(game, "Ana");

    await using match = new TestPage(game.url, ana);

    await match.send({
      kind: "join",
      room: null,
      ticket: null,
      place: "crossroads",
      hero: "swordswoman",
      isAlone: true,
    });
    await match.next("coins"); // what they had before
    await fillPurse(match);
    fights.endPhase();
    await match.next("coins");
    match.close();
    await match.closed;

    await using view = await openPage(pages.url.href, {
      ...SIZE,
      script: findGame(game),
      async prepare(opened) {
        await setCookie(opened, pages.url, ana.cookie);
      },
      isReady: IS_READY,
    });

    const inRoom = Number(await view.evaluate(textOf("lobby-coins-count")));

    expect(inRoom).toBeGreaterThan(0);

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(Number(await view.evaluate(textOf("coins-count")))).toBe(inRoom);

    await view.evaluate(
      `void window.lastSocket.dispatchEvent(new MessageEvent("message", { data: '{"kind":"coins","coins":12345}' }))`,
    );

    expect(await view.evaluate(textOf("coins-count"))).toBe("12.345");
  },
  TEST_MS,
);

/** The last choice of the test reached the server, and so did the ones before it. */
const IS_KEPT = `fetch("${pages.url.origin}${PROFILE_PATH}", { credentials: "include" })
  .then((answer) => answer.json())
  .then(({ preferences }) => preferences.hasLearnedSteps === true)`;

test(
  "the choices of a person follow the account, and nothing of them stays in the browser",
  async () => {
    await using view = await openAs({ pages, game }, { ...SIZE, name: "Bia", isReady: IS_READY });

    expect(await view.evaluate(CHOICES)).toEqual([false, true, true, false]);

    // One after the other, as a person does.
    await view.evaluate(click("hero-iceArcher"));
    await view.evaluate(click("setting-shake"));
    await view.evaluate(click("setting-numbers"));
    await view.evaluate(click("quality-medium"));
    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);
    await view.evaluate(click("skip-steps"));
    await waitUntil(view, IS_KEPT);

    expect(await view.evaluate(IN_BROWSER)).toEqual(NOTHING);

    await view.navigate(pages.url.href);
    await waitUntil(view, IS_READY);

    expect(await view.evaluate(CHOICES)).toEqual([true, false, false, true]);

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(await view.evaluate(`document.getElementById("first-steps").hidden`)).toBe(true);
  },
  TEST_MS,
);

test(
  "who signs out leaves no coins and no choices, and what an old version kept is erased",
  async () => {
    const cookie = await cookieOf(game, "Duda");
    const old = ["nelcota-hero", "nelcota-settings", "nelcota-first-steps"]
      .map((key) => `localStorage.setItem("${key}", "old")`)
      .join(";");

    await using view = await openPage(pages.url.href, {
      ...SIZE,
      script: `${findGame(game)};\n${old}`,
      async prepare(opened) {
        await setCookie(opened, pages.url, cookie);
      },
      isReady: IS_READY,
    });

    await view.evaluate(click("hero-iceArcher"));

    expect(await view.evaluate(textOf("lobby-coins-count"))).toBe("0");

    await view.evaluate(click("account-button"));
    await view.evaluate(click("signed-in-submit"));
    await waitUntil(view, `!document.getElementById("to-account").hidden`);

    expect(await view.evaluate(`document.getElementById("lobby-coins").hidden`)).toBe(true);
    expect(await view.evaluate(CHOICES)).toEqual([false, true, true, false]);
    expect(await view.evaluate(IN_BROWSER)).toEqual(NOTHING);
  },
  TEST_MS,
);
