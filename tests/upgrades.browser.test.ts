import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import { createWallets } from "../apps/server/src/profiles/wallets";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { cookieOf, openAs } from "./test-game";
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
const NEWS = textOf("upgrade-news");
const COINS = textOf("lobby-coins-count");
const CAN_IMPROVE = `document.getElementById("improve").ariaDisabled === "false"`;

/** The forge of somebody with these coins. */
async function openForge(name: string, coins: number): Promise<Bun.WebView> {
  await cookieOf(game, name);

  const account = game.database.$client
    .query<{ id: string }, [string]>("select id from user where name = ?")
    .get(name);

  createWallets(game.database).pay(new Map([[account?.id ?? "", coins]]));

  const view = await openAs({ pages, game }, { name, width: 480, height: 640, isReady: IS_READY });

  await view.evaluate(click("to-upgrades"));

  return view;
}

function choose(move: string): string {
  return `document.querySelector('#upgrade-moves [value="${move}"]').click()`;
}

function lineOf(move: string): string {
  return `document.querySelector('#upgrade-moves label:has([value="${move}"])').textContent`;
}

function wordsOf(id: string): string {
  return `${textOf(id)}.replace(/\\s+/g, " ").trim()`;
}

test(
  "a person pays for a better move, sees what changes and keeps it after opening the page again",
  async () => {
    await using view = await openForge("Ana", 200);

    await view.evaluate(choose("dash"));

    expect(await view.evaluate(lineOf("dash"))).toBe("Investida, nível 0 de 5, 60");
    expect(await view.evaluate(wordsOf("upgrade-damage"))).toBe("Dano 28 passa para 30,8");
    expect(await view.evaluate(wordsOf("upgrade-wait"))).toBe("Espera 5 s passa para 4,7 s");

    await view.evaluate(`document.getElementById("improve").focus()`);
    // Two quick presses are one upgrade.
    await view.evaluate(`${click("improve")}, ${click("improve")}`);
    await waitUntil(view, `${NEWS} === "Investida no nível 1."`);

    expect(await view.evaluate(lineOf("dash"))).toBe("Investida, nível 1 de 5, 120");
    expect(await view.evaluate(COINS)).toBe("140");
    expect(await view.evaluate("document.activeElement.id")).toBe("improve");

    await view.reload();
    await waitUntil(view, `${IS_READY} && ${COINS} === "140"`);

    expect(await view.evaluate(lineOf("dash"))).toBe("Investida, nível 1 de 5, 120");
  },
  TEST_MS,
);

test(
  "each hero has their own levels, and the arrows of the keyboard choose the move",
  async () => {
    await using view = await openForge("Bia", 100);

    await view.evaluate(`document.querySelector("#upgrade-moves :checked").focus()`);
    await press(view, "ArrowDown", 40);

    expect(await view.evaluate(textOf("upgrade-damage-name"))).toBe("Dano por giro");

    await view.evaluate(click("improve"));
    await waitUntil(view, `${NEWS} === "Furacão no nível 1."`);
    await view.evaluate(click("upgrade-hero-iceArcher"));

    expect(await view.evaluate(lineOf("whirlwind"))).toBe("Nevasca, nível 0 de 5, 60");
    expect(await view.evaluate(NEWS)).toBe("");
    expect(await view.evaluate(`document.getElementById("hero-iceArcher").checked`)).toBe(true);
  },
  TEST_MS,
);

test(
  "without the coins it says how many are missing, and nothing is asked",
  async () => {
    await using view = await openForge("Caio", 40);

    expect(await view.evaluate(CAN_IMPROVE)).toBe(false);
    expect(await view.evaluate(textOf("upgrade-need"))).toBe("Faltam 20 moedas.");

    await view.evaluate(click("improve"));

    expect(await view.evaluate(`window.asked.includes("/api/profile/upgrades")`)).toBe(false);
  },
  TEST_MS,
);

test(
  "when the server does not answer, nothing changes and the person may try again",
  async () => {
    await using view = await openForge("Davi", 100);

    await view.evaluate("(window.isServerDown = true)");
    await view.evaluate(click("improve"));
    await waitUntil(view, `${NEWS} === "Não deu para melhorar agora. Tente de novo."`);

    expect(await view.evaluate(COINS)).toBe("100");
    expect(await view.evaluate(lineOf("swing"))).toBe("Atacar, nível 0 de 5, 60");
    expect(await view.evaluate(CAN_IMPROVE)).toBe(true);
  },
  TEST_MS,
);
