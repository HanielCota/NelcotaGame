import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { openAs } from "./test-game";
import { openRoom, sendFriend } from "./test-room";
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

const IS_READY = `document.getElementById("play").ariaDisabled === "false" && !document.getElementById("lobby").hidden`;

async function openLobby(): Promise<Bun.WebView> {
  return await openAs({ pages, game }, { name: "Ana", width: 480, height: 640, isReady: IS_READY });
}

const SIZES = [
  [320, 640],
  [390, 844],
  [768, 1024],
  [740, 360],
  [1280, 720],
] as const;

const BAR =
  "#lobby-title, #lobby-coins, #tabs button, #menu-button, #account-button, #contacts-button, #room-chat-button";
const ACTIONS = "#lobby-actions > *";

/** The parts of a page before the match that are seen, and which ones cover others or are cut. */
function checkPage(page: string): string {
  return `(async () => {
    const frame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    await frame();
    await frame();

    const parts = [...document.querySelectorAll("${BAR}, ${ACTIONS}, ${page}")]
      .map((part) => ({ id: part.id || part.innerText.replace(/\\s+/g, " "), box: part.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0);
    const isOver = ({ box: one }, { box: other }) =>
      one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;

    return {
      size: [innerWidth, innerHeight],
      parts: parts.length,
      over: parts.flatMap((one, place) =>
        parts.slice(place + 1).filter((other) => isOver(one, other)).map(({ id }) => one.id + " / " + id),
      ),
      outside: parts
        .filter(({ box }) => box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight)
        .map(({ id }) => id),
    };
  })()`;
}

const MANY_COINS = `void window.lastSocket.dispatchEvent(new MessageEvent("message", { data: '{"kind":"coins","coins":999999}' }))`;

/** Goes through every size in the same window. */
async function checkSizes(view: Bun.WebView, parts: string): Promise<unknown[]> {
  const answers: unknown[] = [];

  for (const [width, height] of SIZES) {
    // eslint-disable-next-line no-await-in-loop -- one size after the other
    await view.resize(width, height);
    // eslint-disable-next-line no-await-in-loop -- the reason above
    answers.push(await view.evaluate(checkPage(parts)));
  }

  return answers;
}

/** What a page without problems answers, with how many parts it shows in each size. */
function perfect(counts: readonly number[]): unknown[] {
  return SIZES.map((size, place) => ({ size, parts: counts[place], over: [], outside: [] }));
}

test(
  "in every size, no part of a room with friends covers another one or leaves the window",
  async () => {
    await using view = await openLobby();
    const invite = await openRoom(view);

    await using _second = await sendFriend(game, invite, "WWWWWWWWWWWWWW");
    await using _third = await sendFriend(game, invite, "Caio");

    await waitUntil(view, `document.querySelectorAll("#spots .plate:not([hidden])").length === 3`);
    await view.evaluate(MANY_COINS);

    // The widest one has room for one more way to the heroes.
    expect(await checkSizes(view, "#spots .plate, #spots .invite")).toEqual(
      perfect([18, 18, 18, 18, 19]),
    );
  },
  TEST_MS,
);

test.each([
  ["to-home", "#mission, #nearby", [13, 13, 13, 13, 14]],
  ["to-play", ".way .words, #phases li", [13, 13, 13, 13, 18]],
  ["to-heroes", "#hero-title, #hero-choice label", [20, 20, 20, 20, 20]],
  [
    "to-upgrades",
    "#upgrades h2, #upgrade-moves label, #upgrade-hero label, #upgrade-offer",
    [25, 25, 25, 25, 25],
  ],
  ["to-shop", "#offer h2, #buy, #goods label", [20, 20, 20, 20, 20]],
] as const)(
  "in every size, no part of the page that %s opens covers another one or leaves the window",
  async (tab, parts, counts) => {
    await using view = await openLobby();

    await view.evaluate(click(tab));

    expect(await view.evaluate(`document.getElementById("${tab}").ariaCurrent`)).toBe("page");

    expect(await checkSizes(view, parts)).toEqual(perfect(counts));
  },
  TEST_MS,
);
