import { afterAll, expect, test } from "bun:test";

import { startTestServer } from "../apps/server/src/accounts/test-accounts";
import page from "../apps/web/src/app/index.html";
import { waitUntil } from "../apps/web/src/app/test-page";
import { watchFights } from "./test-fight";
import { openAs } from "./test-game";
import { openRoom, sendFriend } from "./test-room";
import { click, textOf } from "./test-view";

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
const CAN_PLAY = `document.getElementById("play").textContent === "Jogar" && document.getElementById("play").ariaDisabled === "false"`;
const IS_PLAYING = `!document.getElementById("hud").hidden && document.getElementById("here").textContent !== ""`;
const WATCHED = `(document.getElementById("watch").hidden ? "" : ${textOf("watch-name")})`;

test(
  "who fell is taken to the campfire, watches a friend and changes to another one",
  async () => {
    using fights = watchFights();
    await using view = await openAs(
      { pages, game },
      { name: "Ana", width: 480, height: 640, isReady: IS_READY },
    );
    const invite = await openRoom(view);

    await using bia = await sendFriend(game, invite);
    await using caio = await sendFriend(game, invite, "Caio");

    await bia.send({ kind: "ready", isReady: true });
    await caio.send({ kind: "ready", isReady: true });
    await view.evaluate(click("play"));
    await waitUntil(view, CAN_PLAY);
    await view.evaluate(click("play"));
    await waitUntil(view, IS_PLAYING);

    fights.moveTo("player-1", "bandstand");
    fights.moveTo("player-3", "lagoon");
    fights.fell("player-1");
    await waitUntil(view, `${textOf("down-text")}.includes("levando você para a fogueira")`);

    expect(await view.evaluate(WATCHED)).toBe("");

    await waitUntil(view, `${WATCHED} === "Bia"`);

    expect(await view.evaluate(textOf("down-text"))).toContain("um amigo precisa ficar 5 segundos");
    expect(await view.evaluate(textOf("here"))).toBe("Rancho");

    // Held until the page answers, because each picture takes long here.
    await view.cdp("Input.dispatchKeyEvent", { type: "keyDown", code: "KeyD", key: "d" });
    await waitUntil(view, `${WATCHED} === "Caio" && ${textOf("here")} === "Lagoa"`);
    await view.cdp("Input.dispatchKeyEvent", { type: "keyUp", code: "KeyD", key: "d" });
    await view.evaluate(click("watch-next"));
    await waitUntil(view, `${WATCHED} === "Bia"`);
  },
  TEST_MS,
);
