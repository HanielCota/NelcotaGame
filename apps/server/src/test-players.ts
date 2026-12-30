import type { Players } from "./accounts/account-players";
import type { Friendships } from "./contacts/friendships";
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

    return Promise.resolve(cookie.startsWith(COOKIE) ? cookie.slice(COOKIE.length) : null);
  },
  readName: (id) => id,
};

/** For the tests where nobody knows anybody. The ones about friends use a real database. */
export const NO_FRIENDSHIPS: Friendships = {
  list: () => [],
  areFriends: () => false,
  ask: () => ({ problem: "noAccount" }),
  accept: () => false,
  remove: () => undefined,
};

/** For the tests where nobody wins coins. The ones about coins use a real database. */
export const NO_WALLETS: Wallets = { read: () => 0, pay: () => new Map() };
