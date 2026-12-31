import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import { createWallets } from "../apps/server/src/profiles/wallets";
import { TestPage } from "../apps/server/src/test-page";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { accountOf, cookieOf, openAs } from "./test-game";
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
const IS_PLAYING = `document.getElementById("lobby").hidden && ${textOf("here")} !== ""`;
const NEWS = textOf("shop-news");
const COINS = textOf("lobby-coins-count");
const BUY = `${textOf("buy")}.replace(/\\s+/g, " ").trim()`;
/** The picture of the hero in the first page. */
const DRESS = `document.querySelector("#home [data-hero-art]").getAttribute("src")`;

/** The stall, for somebody with these coins. */
async function openStall(name: string, coins: number): Promise<Bun.WebView> {
  await cookieOf(game, name);
  createWallets(game.database).pay(new Map([[accountOf(game, name), coins]]));

  const view = await openAs({ pages, game }, { name, width: 480, height: 640, isReady: IS_READY });

  await view.evaluate(click("to-shop"));

  return view;
}

/** Waits until the first person of the room comes in other clothes. */
async function hearClothes(friend: TestPage): Promise<string> {
  const outfit = (await friend.next("waiting")).room.seats[0]?.outfit ?? null;

  return outfit ?? (await hearClothes(friend));
}

function choose(good: string): string {
  return `document.querySelector('#goods [value="${good}"]').click()`;
}

function stateOf(good: string): string {
  return `document.querySelector('#goods label:has([value="${good}"]) .state').textContent`;
}

test(
  "clothes are bought, worn at once, kept after opening the page again and taken off",
  async () => {
    await using view = await openStall("Ana", 1000);

    const usual = await view.evaluate(DRESS);

    expect(await view.evaluate(BUY)).toBe("Comprar 900 moedas");

    await view.evaluate(`document.getElementById("buy").focus()`);
    // Two quick presses are one purchase.
    await view.evaluate(`${click("buy")}, ${click("buy")}`);
    await waitUntil(view, `${NEWS} === "Roupa comprada. A Espadachim já está com ela."`);

    expect(await view.evaluate(COINS)).toBe("100");
    expect(await view.evaluate(stateOf("saoJoao"))).toBe("Em uso");
    expect(await view.evaluate("document.activeElement.id")).toBe("buy");
    await waitUntil(view, `${DRESS} !== ${JSON.stringify(usual)}`);

    await view.reload();
    await waitUntil(view, `${IS_READY} && ${COINS} === "100"`);
    await waitUntil(view, `${DRESS} !== ${JSON.stringify(usual)}`);

    await view.evaluate(click("buy"));
    await waitUntil(view, `${DRESS} === ${JSON.stringify(usual)}`);

    expect(await view.evaluate(stateOf("saoJoao"))).toBe("Sua");
  },
  TEST_MS,
);

test(
  "a friend in the same room sees the new clothes",
  async () => {
    await using view = await openStall("Bia", 900);

    await view.evaluate(`${click("to-play")}, ${click("play-together")}`);
    await waitUntil(view, `document.getElementById("lobby-address").value !== ""`);

    const address = String(await view.evaluate(`document.getElementById("lobby-address").value`));

    await using friend = new TestPage(game.url, { cookie: await cookieOf(game, "Caio") });

    await friend.send({
      kind: "join",
      room: new URL(address).searchParams.get("sala"),
      ticket: null,
      place: "ranch",
      hero: "iceArcher",
      isAlone: false,
    });
    expect((await friend.next("waiting")).room.seats[0]?.outfit).toBeNull();

    await view.evaluate(`${click("to-shop")}, ${click("buy")}`);
    await waitUntil(view, `${NEWS} !== ""`);

    expect(await hearClothes(friend)).toBe("saoJoao");
  },
  TEST_MS,
);

test(
  "the drinks go to the match with their number",
  async () => {
    await using view = await openStall("Davi", 130);

    await view.evaluate(`document.querySelector("#goods :checked").focus()`);
    await press(view, "ArrowUp", 38);
    expect(await view.evaluate(textOf("offer-name"))).toBe("Cajuína");

    await view.evaluate(click("buy"));
    await waitUntil(view, `${NEWS} === "Cajuína comprada."`);
    await view.evaluate(click("buy"));
    await waitUntil(view, `${COINS} === "10"`);

    expect(await view.evaluate(textOf("shop-need"))).toBe("Você tem 2 na bolsa. Faltam 50 moedas.");
    expect(await view.evaluate(`document.getElementById("buy").ariaDisabled`)).toBe("true");

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(await view.evaluate(`document.getElementById("drink").hidden`)).toBe(false);
    expect(await view.evaluate(textOf("drink-count"))).toBe("2");
  },
  TEST_MS,
);

test(
  "a player without drinks sees no drink button in the match",
  async () => {
    await using view = await openStall("Edu", 0);

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(await view.evaluate(`document.getElementById("drink").hidden`)).toBe(true);
  },
  TEST_MS,
);

test(
  "when the server does not answer, nothing is sold and the person may try again",
  async () => {
    await using view = await openStall("Gil", 700);

    await view.evaluate(choose("pitanga"));
    await view.evaluate("(window.isServerDown = true)");
    await view.evaluate(click("buy"));
    await waitUntil(view, `${NEWS} === "Não deu certo agora. Tente de novo."`);

    expect(await view.evaluate(COINS)).toBe("700");
    expect(await view.evaluate(stateOf("pitanga"))).toBe("600");
    expect(await view.evaluate(`document.getElementById("buy").ariaDisabled`)).toBe("false");
  },
  TEST_MS,
);
