import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { watchFights } from "./test-fight";
import { openAs } from "./test-game";
import { click, textOf } from "./test-view";

const TEST_MS = 90_000;
const STAGE_MS = 25_000;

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
const HELD = `document.querySelectorAll("#chestnuts [data-held]").length`;

const titleIs = (title: string): string =>
  `document.getElementById("goal-title").textContent === "${title}"`;

async function reach(view: Bun.WebView, condition: string): Promise<void> {
  await waitUntil(view, condition, Date.now() + STAGE_MS);
}

/** Watches from the start, because the name leaves the screen after a few seconds. */
const LISTEN = `void (() => {
  const news = document.getElementById("news");

  window.told = [];
  new MutationObserver(() => window.told.push(news.textContent)).observe(news, { childList: true, subtree: true });
})()`;

test(
  "the chestnuts open the last fight, and the match is won when his own grows",
  async () => {
    using fights = watchFights();

    await using view = await openAs(
      { pages, game },
      { name: "Ana", width: 480, height: 640, isReady: IS_READY },
    );

    await view.evaluate(click("play-alone"));
    await waitUntil(view, IS_PLAYING);

    expect(await view.evaluate(HELD)).toBe(0);

    await view.evaluate(LISTEN);
    fights.endAnother(5);
    await reach(view, titleIs("Fase 5 vencida"));
    await reach(view, titleIs("Acenda o altar"));

    expect(await view.evaluate(HELD)).toBe(5);
    expect(await view.evaluate(textOf("here"))).toBe("Fogueira");

    fights.moveEverybodyTo("crossroads");
    await reach(view, titleIs("Alguém acordou"));
    await reach(view, titleIs("Fase 6: derrote o Caju Bravo"));

    expect(await view.evaluate(`window.told.includes("Caju Bravo")`)).toBe(true);

    fights.endPhase();
    await reach(view, titleIs("O sertão está livre"));
    await reach(view, `document.getElementById("victory").open`);

    expect(await view.evaluate(textOf("victory-text"))).toContain("Caju Bravo derrotado");
  },
  TEST_MS,
);
