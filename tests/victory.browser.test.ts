import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import type { Result } from "../packages/protocol/src/protocol";
import { openAs } from "./test-game";
import { openRoom } from "./test-room";
import { click, press, textOf } from "./test-view";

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
const IS_PLAYING = `!document.getElementById("hud").hidden && document.getElementById("here").textContent !== ""`;
const IS_OPEN = `document.getElementById("victory").open`;
const FOCUS = "document.activeElement.id";

const ANA: Result = {
  care: 0,
  id: "player-1",
  nickname: "Ana",
  hero: "swordswoman",
  outfit: null,
  damage: 12_480,
  defeats: 41,
  falls: 1,
  coins: 1512,
};
const FRIENDS: readonly Result[] = [
  { ...ANA, id: "player-2", nickname: "WWWWWWWWWWWWWW", hero: "iceArcher", coins: 900 },
  { ...ANA, id: "player-3", nickname: "Caio", damage: 0, defeats: 0, falls: 12 },
  { ...ANA, id: "player-4", nickname: "Davi", hero: "iceArcher" },
];

async function openLobby(): Promise<Bun.WebView> {
  return await openAs({ pages, game }, { name: "Ana", width: 480, height: 640, isReady: IS_READY });
}

/** What the server says when the last king falls, which takes a whole match to happen. */
async function win(view: Bun.WebView, results: readonly Result[]): Promise<void> {
  const message = JSON.stringify(JSON.stringify({ kind: "won", results }));

  await view.evaluate(
    `void window.lastSocket.dispatchEvent(new MessageEvent("message", { data: ${message} }))`,
  );
}

async function winAlone(view: Bun.WebView): Promise<void> {
  await view.evaluate(click("play-alone"));
  await waitUntil(view, IS_PLAYING);
  await win(view, [ANA]);
}

test(
  "who won alone sees what they did and received, and plays again with one press",
  async () => {
    await using view = await openLobby();

    await winAlone(view);

    expect(await view.evaluate(IS_OPEN)).toBe(true);
    expect(await view.evaluate(FOCUS)).toBe("victory-again");
    expect(await view.evaluate(textOf("victory-coins"))).toBe("+1.512");
    expect(
      await view.evaluate(
        `[...document.querySelectorAll("#victory-people :is(h3, .role, dt, dd)")].map((part) => part.textContent)`,
      ),
    ).toEqual([
      "Ana",
      "Você: Espadachim",
      "Dano",
      "12.480",
      "Cura e escudo",
      "0",
      "Inimigos",
      "41",
      "Quedas",
      "1",
    ]);

    const before = await view.evaluate("(window.wonSocket = window.lastSocket, true)");

    expect(before).toBe(true);

    await view.evaluate(click("victory-again"));
    await waitUntil(view, `window.lastSocket !== window.wonSocket && ${IS_PLAYING}`);

    expect(await view.evaluate(IS_OPEN)).toBe(false);
  },
  TEST_MS,
);

test(
  "Esc goes back to the meadow, and the other button to the home",
  async () => {
    await using view = await openLobby();

    await winAlone(view);
    await press(view, "Escape", 27);
    await waitUntil(view, `!${IS_OPEN}`);

    expect(await view.evaluate(IS_PLAYING)).toBe(true);
    expect(await view.evaluate(`document.getElementById("menu").open`)).toBe(false);

    await win(view, [ANA]); // as after a connection that fell, and they already read it

    expect(await view.evaluate(IS_OPEN)).toBe(false);

    await view.evaluate(click("menu-button"));
    await view.evaluate(click("menu-leave"));
    await waitUntil(view, IS_READY);
    await winAlone(view);
    await view.evaluate(click("victory-leave"));

    expect(await view.evaluate(`document.getElementById("home").hidden`)).toBe(false);
    expect(await view.evaluate(FOCUS)).toBe("play");
  },
  TEST_MS,
);

test(
  "the friends who already went back do not take the results away",
  async () => {
    await using view = await openLobby();

    await openRoom(view);
    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);
    await win(view, [ANA, ...FRIENDS]);

    expect(await view.evaluate(textOf("victory-leave"))).toBe("Sair da sala");

    // All in one go, because the real room goes on playing, and its next state would open the match.
    const seat = `{ id: "player-1", nickname: "Ana", hero: "swordswoman", outfit: null, isHost: true, isReady: false, isAway: false }`;
    const seen = await view.evaluate(`(() => {
      const look = () => ({ isOpen: ${IS_OPEN}, isLobbyHidden: document.getElementById("lobby").hidden, focus: ${FOCUS} });

      window.lastSocket.dispatchEvent(new MessageEvent("message", { data: JSON.stringify({ kind: "waiting", match: 1, room: { seats: [${seat}, null, null, null], canStart: true } }) }));

      const gathered = look();

      ${click("victory-again")};

      return [gathered, look()];
    })()`);

    expect(seen).toEqual([
      { isOpen: true, isLobbyHidden: false, focus: "victory-again" },
      { isOpen: false, isLobbyHidden: false, focus: "play" },
    ]);
  },
  TEST_MS,
);

const SIZES = [
  [320, 640],
  [390, 844],
  [768, 1024],
  [740, 360],
  [1280, 720],
] as const;

/** The parts that leave the window or cover others. The list of people may scroll on a small phone. */
const CHECK = `(async () => {
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  const boxOf = (part) => part.getBoundingClientRect();
  const parts = [...document.querySelectorAll("#victory-people .plate, #victory footer > *, #victory .close")]
    .map((part) => ({ id: part.id || part.className, box: boxOf(part) }))
    .filter(({ box }) => box.width > 1);
  const list = document.getElementById("victory-people");
  const last = list.lastElementChild;

  list.scrollTo(0, 0);

  const isFirstSeen = boxOf(list.firstElementChild).top >= boxOf(list).top;

  last.scrollIntoView();

  const isOver = ({ box: one }, { box: other }) =>
    one.left < other.right - 1 && one.right > other.left + 1 && one.top < other.bottom - 1 && one.bottom > other.top + 1;
  const words = [...document.querySelectorAll("#victory-people :is(dt, dd, .role)")];

  return {
    size: [innerWidth, innerHeight],
    people: list.children.length,
    over: parts.filter(({ id }) => id !== "plate").flatMap((one, place, all) =>
      all.slice(place + 1).filter((other) => isOver(one, other)).map(({ id }) => one.id + " / " + id)),
    outside: parts.filter(({ box }) => box.left < 0 || box.right > innerWidth).map(({ id }) => id),
    isFirstSeen,
    isNameWhole: [...document.querySelectorAll("#victory-people h3")].every((name) => boxOf(name).height >= 20),
    isLastSeen: boxOf(last).bottom <= boxOf(document.querySelector("#victory footer")).top,
    cut: words.filter((word) => word.scrollWidth > word.clientWidth + 1).map((word) => word.textContent),
  };
})()`;

test(
  "in every size, four people and the buttons fit in the results",
  async () => {
    await using view = await openLobby();

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);
    await win(view, [ANA, ...FRIENDS]);

    for (const [width, height] of SIZES) {
      // eslint-disable-next-line no-await-in-loop -- one size after the other, in the same window
      await view.resize(width, height);

      // eslint-disable-next-line no-await-in-loop -- the reason above
      expect(await view.evaluate(CHECK)).toEqual({
        size: [width, height],
        people: 4,
        over: [],
        outside: [],
        isFirstSeen: true,
        isNameWhole: true,
        isLastSeen: true,
        cut: [],
      });
    }
  },
  TEST_MS,
);
