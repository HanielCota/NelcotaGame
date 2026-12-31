import { NO_LEVELS } from "@nelcota/game";

import type { Players } from "./accounts/account-players";
import type { Friendships } from "./contacts/friendships";
import type { Shop } from "./profiles/shop";
import type { Upgrades } from "./profiles/upgrades";
import type { Wallets } from "./profiles/wallets";

const COOKIE = "test-player=";

/** The cookie of somebody who is signed in, without an account. */
export function signedInAs(name: string): string {
  return `${COOKIE}${name}`;
}

/** For the tests of what happens after somebody signed in. The id of each one is their name. */
export const TEST_PLAYERS: Players = {
  find({ headers }) {
    const cookie = headers.get("cookie") ?? "";

    return Promise.resolve(
      cookie.startsWith(COOKIE)
        ? { player: cookie.slice(COOKIE.length), isActive: () => true }
        : null,
    );
  },
  readName: (id) => id,
};

/** For the tests where nobody knows anybody. The ones about friends use a real database. */
export const NO_FRIENDSHIPS: Friendships = {
  list: () => [],
  close: () => undefined,
  renew: () => undefined,
  areFriends: () => false,
  ask: () => ({ problem: "noAccount" }),
  accept: () => false,
  remove: () => undefined,
};

/** For the tests where nobody wins coins. The ones about coins use a real database. */
export const NO_WALLETS: Wallets = { read: () => 0, pay: () => new Map(), defer: () => undefined };

/** For the tests where nobody has coins to make anything better. */
export const NO_UPGRADES: Upgrades = {
  read: () => ({
    swordswoman: NO_LEVELS,
    iceArcher: NO_LEVELS,
    vampireMaid: NO_LEVELS,
    eclipseMage: NO_LEVELS,
    bonfireMage: NO_LEVELS,
    gravityMage: NO_LEVELS,
    leafSwordsman: NO_LEVELS,
    stormRunner: NO_LEVELS,
  }),
  readHero: () => NO_LEVELS,
  buy: () => "tooExpensive",
};

/** For the tests where nobody has coins to buy anything. */
export const NO_SHOP: Shop = {
  read: () => ({
    drinks: 0,
    purchases: 0,
    outfits: [],
    worn: {
      swordswoman: null,
      iceArcher: null,
      vampireMaid: null,
      eclipseMage: null,
      bonfireMage: null,
      gravityMage: null,
      leafSwordsman: null,
      stormRunner: null,
    },
  }),
  serve: () => "tooExpensive",
  drink: () => null,
};
