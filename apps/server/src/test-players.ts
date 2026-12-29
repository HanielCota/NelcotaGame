import type { Players } from "./accounts/account-players";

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
