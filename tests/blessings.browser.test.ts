import { afterAll, expect, spyOn, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import type { Gifts } from "../packages/game/src/blessings/blessings";
import { Fight } from "../packages/game/src/fight";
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
const entrances = spyOn(Fight.prototype, "enter");

afterAll(async () => {
  entrances.mockRestore();
  await Promise.all([pages.stop(true), game.stop()]);
});

const IS_READY = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;
const IS_PLAYING = `!document.getElementById("hud").hidden && document.getElementById("here").textContent !== ""`;
const IS_OFFERED = `document.getElementById("gift").checkVisibility()`;
const OWNED = `[...document.querySelectorAll("#blessings .for-readers")].map((part) => part.textContent).join("; ")`;

/** The last match that somebody entered. */
function lastFight(): Fight {
  const fight = entrances.mock.contexts.at(-1);

  if (!(fight instanceof Fight)) {
    throw new Error("Nobody entered a match.");
  }

  return fight;
}

/** What the match gives when a boss falls, which takes long to happen. */
function offer(gifts: Gifts): void {
  const fight = lastFight();

  for (const [id, player] of fight.players) {
    fight.players.set(id, { ...player, gifts });
  }
}

test(
  "a key, and then a click, choose the blessings, and the match goes on with them",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Ana", width: 1000, height: 600, isReady: IS_READY },
    );

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(await view.evaluate(IS_OFFERED)).toBe(false);

    offer({ taken: ["fury"], offer: ["embers", "fury", "bark"], owed: 1 });
    await waitUntil(view, IS_OFFERED);

    expect(await view.evaluate(`document.getElementById("gift-news").textContent`)).toBe(
      "Escolha uma bênção: 1, Brasa de São João; 2, Fúria do Mandacaru; 3, Casca de Aroeira.",
    );

    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", code: "Digit2", key: "2" });
    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", code: "Digit2", key: "2" });
    await waitUntil(view, `${OWNED} === "Fúria do Mandacaru: +24% de dano em todos os golpes"`);

    // The next choice was waiting.
    expect(await view.evaluate(IS_OFFERED)).toBe(true);

    await view.evaluate(`document.querySelector("#gift-cards button").click()`);
    await waitUntil(
      view,
      `!(${IS_OFFERED}) && document.querySelectorAll("#blessings li").length > 0`,
    );

    expect(lastFight().players.get("player-1")?.gifts).toMatchObject({ offer: [], owed: 0 });
  },
  TEST_MS,
);

/** Three friends and some hits in a row, which would take long to happen. */
const FILL_LEFT_SIDE = `void (() => {
  const friend = '<li><span class="ring"></span><p class="title">Bia</p><div class="bar"></div></li>';

  document.getElementById("party").innerHTML = friend.repeat(3);
  document.getElementById("combo-hits").textContent = "12";
  document.getElementById("combo").hidden = false;
})()`;

/** What the cards cover when nothing is still moving, and the middle of the screen if they reach it. */
const COVERED = `(async () => {
  const moving = ["gift", "combo"].flatMap((id) => document.getElementById(id).getAnimations());

  await Promise.all(moving.map(({ finished }) => finished));

  const gift = document.getElementById("gift").getBoundingClientRect();
  const covered = ["hero", "blessings", "party", "combo", "goal", "target", "map", "moves"].filter((id) => {
    const part = document.getElementById(id);
    const { left, right, top, bottom, width, height } = part.getBoundingClientRect();
    const isShown = part.checkVisibility() && width > 0 && height > 0;

    return isShown && left < gift.right && right > gift.left && top < gift.bottom && bottom > gift.top;
  });

  return gift.right > innerWidth * 0.36 ? ["middle", ...covered] : covered;
})()`;

test(
  "the cards leave the middle of the screen free and cover nothing",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Caio", width: 1600, height: 900, isReady: IS_READY },
    );

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    // The longest texts, at the last level.
    const taken = ["embers", "embers", "breath", "breath", "star", "star"] as const;

    offer({ taken, offer: ["embers", "breath", "star"], owed: 0 });
    await waitUntil(view, IS_OFFERED);
    await view.evaluate(FILL_LEFT_SIDE);

    const covered = new Map<string, unknown>();

    for (const [width, height] of [
      [1600, 900],
      [1366, 768],
      [1280, 720],
      [1100, 600],
      [1000, 500],
      [844, 390],
    ] as const) {
      // eslint-disable-next-line no-await-in-loop -- the same page has one size at a time
      await view.resize(width, height);
      // eslint-disable-next-line no-await-in-loop -- the same page has one size at a time
      covered.set(`${width}x${height}`, await view.evaluate(COVERED));
    }

    expect(Object.fromEntries(covered)).toEqual({
      "1600x900": [],
      "1366x768": [],
      "1280x720": [],
      "1100x600": [],
      "1000x500": [],
      "844x390": [],
    });
  },
  TEST_MS,
);

test(
  "on a phone 320 pixels wide the three cards fit and can be touched",
  async () => {
    await using view = await openAs(
      { pages, game },
      { name: "Bia", width: 320, height: 568, isReady: IS_READY },
    );

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);
    offer({ taken: [], offer: ["embers", "thunder", "star"], owed: 0 });
    await waitUntil(view, IS_OFFERED);

    const isWhole =
      await view.evaluate(`[...document.querySelectorAll("#gift-cards button")].every((card) => {
      const { left, right, top, bottom, height } = card.getBoundingClientRect();

      return left >= 0 && right <= innerWidth && top >= 0 && bottom <= innerHeight && height >= 44;
    })`);

    expect(isWhole).toBe(true);
  },
  TEST_MS,
);
