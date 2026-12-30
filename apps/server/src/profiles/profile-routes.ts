import {
  type Profile,
  PROFILE_PATH,
  readPreferenceChange,
  readShopOrder,
  readUpgradeOrder,
  SHOP_PATH,
  UPGRADES_PATH,
} from "@nelcota/protocol";

import type { Players } from "../accounts/account-players";
import { answerPage, findKnownPage } from "../known-page";
import { createAttemptLimit } from "../pace";
import type { PreferenceBook } from "./preferences";
import type { Shop, ShopRefusal } from "./shop";
import type { UpgradeRefusal, Upgrades } from "./upgrades";
import type { Wallets } from "./wallets";

/** Far more than somebody changes by hand. */
const CHANGES = { most: 150, milliseconds: 5 * 60 * 1000 };

interface Parts {
  players: Players;
  preferences: PreferenceBook;
  wallets: Wallets;
  upgrades: Upgrades;
  shop: Shop;
  readClock?: () => number;
}

export type ProfileRoutes = Record<string, (request: Request) => Promise<Response>>;

function refuse(status: number, code: string, message: string): Response {
  return Response.json({ code, message }, { status });
}

const REFUSALS: Readonly<
  Record<UpgradeRefusal | ShopRefusal, readonly [code: string, message: string]>
> = {
  tooFar: ["TOO_FAR", "The one before this one is missing."],
  tooExpensive: ["TOO_EXPENSIVE", "There are not enough coins."],
  notOwned: ["NOT_OWNED", "These clothes were not bought for this hero."],
};

const SIGNED_OUT = { status: 401, code: "SIGNED_OUT", message: "Only for who is signed in." };

/** What somebody sent, after the server knows who it is. */
type Change = (player: string, text: string) => Response;

/** Only who is signed in, in a page of the game and without hurry, changes something of theirs. */
function createChangeDoor(
  players: Players,
  readClock: () => number,
): (request: Request, apply: Change) => Promise<Response> {
  const mayChange = createAttemptLimit(CHANGES, readClock);

  return async (request, apply) => {
    // The cookie goes with a request of any site, so the page has to be the one of the game.
    if (findKnownPage(request) === null) {
      return refuse(403, "UNKNOWN_PAGE", "This page may not change the profile.");
    }

    const text = await request.text();
    const player = await players.find(request);

    if (player === null) {
      return refuse(SIGNED_OUT.status, SIGNED_OUT.code, SIGNED_OUT.message);
    }

    if (!mayChange(player)) {
      return refuse(429, "TOO_MANY", "Too many changes. Wait some minutes.");
    }

    return apply(player, text);
  };
}

/** Everything that is paid with coins, or that was. The answer is how the profile is after it. */
function createOrders(
  { upgrades, shop }: Pick<Parts, "upgrades" | "shop">,
  tell: (player: string) => Response,
): { improve: Change; trade: Change } {
  function answer(player: string, refusal: UpgradeRefusal | ShopRefusal | null): Response {
    return refusal === null ? tell(player) : refuse(409, ...REFUSALS[refusal]);
  }

  return {
    improve(player, text) {
      const order = readUpgradeOrder(text);

      if (order === null) {
        return refuse(400, "INVALID_ORDER", "This is not an order of an upgrade.");
      }

      return answer(player, upgrades.buy(player, order));
    },
    trade(player, text) {
      const order = readShopOrder(text);

      if (order === null) {
        return refuse(400, "INVALID_ORDER", "This is not an order of the shop.");
      }

      return answer(player, shop.serve(player, order));
    },
  };
}

/** What the server keeps about who is signed in: they read all of it, and change only what they choose. */
export function createProfileRoutes(
  { players, preferences, wallets, upgrades, shop, readClock = () => performance.now() }: Parts,
  isPageElsewhere: boolean,
): ProfileRoutes {
  const change = createChangeDoor(players, readClock);
  const { improve, trade } = createOrders({ upgrades, shop }, tell);

  function tell(player: string): Response {
    const profile: Profile = {
      coins: wallets.read(player),
      preferences: preferences.read(player),
      levels: upgrades.read(player),
      goods: shop.read(player),
    };

    return Response.json(profile, { headers: { "cache-control": "no-store" } });
  }

  async function read(request: Request): Promise<Response> {
    const player = await players.find(request);

    if (player === null) {
      return refuse(SIGNED_OUT.status, SIGNED_OUT.code, SIGNED_OUT.message);
    }

    return tell(player);
  }

  function choose(player: string, text: string): Response {
    const wanted = readPreferenceChange(text);

    if (wanted === null) {
      return refuse(400, "INVALID_CHANGE", "This is not a change of the preferences.");
    }

    preferences.change(player, wanted);

    return new Response(null, { status: 204 });
  }

  async function takeOrder(request: Request, apply: Change): Promise<Response> {
    return request.method === "POST"
      ? await change(request, apply)
      : new Response(null, { status: 405, headers: { allow: "POST" } });
  }

  async function answer(request: Request): Promise<Response> {
    switch (request.method) {
      case "GET":
        return await read(request);
      case "PATCH":
        return await change(request, choose);
      default:
        return new Response(null, { status: 405, headers: { allow: "GET, PATCH" } });
    }
  }

  return {
    [PROFILE_PATH]: async (request) =>
      await answerPage(request, isPageElsewhere, async () => await answer(request)),
    [UPGRADES_PATH]: async (request) =>
      await answerPage(request, isPageElsewhere, async () => await takeOrder(request, improve)),
    [SHOP_PATH]: async (request) =>
      await answerPage(request, isPageElsewhere, async () => await takeOrder(request, trade)),
  };
}
