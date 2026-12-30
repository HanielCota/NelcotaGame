import type { TestServer } from "../apps/server/src/accounts/test-accounts";
import { TestPage } from "../apps/server/src/test-page";
import { waitUntil } from "../apps/web/src/app/test-page";
import { cookieOf } from "./test-game";
import { click } from "./test-view";

/** Opens a room from the home, as a person does, and answers the address of its invite. */
export async function openRoom(view: Bun.WebView): Promise<string> {
  await view.evaluate(click("play"));
  await view.evaluate(click("play-together"));
  await waitUntil(view, `!document.getElementById("lobby-invite").hidden`);

  return String(await view.evaluate(`document.getElementById("lobby-address").value`));
}

/** A friend without the picture of the game, because each picture takes long here. */
export async function sendFriend(
  game: TestServer,
  invite: string,
  name = "Bia",
): Promise<TestPage> {
  const friend = new TestPage(game.url, { cookie: await cookieOf(game, name) });
  const room = new URL(invite).searchParams.get("sala");

  await friend.send({
    kind: "join",
    room,
    ticket: null,
    place: "ranch",
    hero: "swordswoman",
    isAlone: false,
  });
  await friend.next("welcome");

  return friend;
}
