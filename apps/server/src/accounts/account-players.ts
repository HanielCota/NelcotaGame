import { EXPECTED_ACCOUNT } from "@nelcota/protocol";
import { eq } from "drizzle-orm";

import type { Accounts } from "./accounts";
import type { AccountsDatabase } from "./database";
import { user } from "./tables";

const RECHECK_MS = 1000;

export interface Admission {
  readonly player: string;
  readonly isActive: () => boolean;
}

/** Who may play. Only the accounts know it, and the rooms ask here. */
export interface Players {
  /** The id of the account that the request is signed in to. Null when there is none. */
  find: (request: Request) => Promise<Admission | null>;
  /** The name of now, which the person may change at any moment. Null after the account was deleted. */
  readName: (id: string) => string | null;
}

/** Everybody who is signed in to an account may play. */
export function createAccountPlayers(accounts: Accounts, database: AccountsDatabase): Players {
  // A prepared lookup by primary key, without keeping a cookie or token on the socket.
  const active = database.$client.query<{ expires_at: number }, [string, string]>(
    "SELECT expires_at FROM session WHERE id = ? AND user_id = ?",
  );

  return {
    async find({ headers }) {
      const session = await accounts.api.getSession({
        headers,
        query: { disableRefresh: true }, // a WebSocket could not give the new cookie to the page
      });

      if (session === null) {
        return null;
      }

      const player = session.user.id;
      const expected = headers.get(EXPECTED_ACCOUNT);

      if (expected !== null && expected !== player) {
        return null;
      }

      const id = session.session.id;
      let revision = -1;
      let until = 0;

      // Revocation invalidates the cache immediately. No query for each step of a match.
      function isActive(): boolean {
        const now = Date.now();

        if (now < until && revision === accounts.readRevision()) {
          return true;
        }

        const expires = active.get(id, player)?.expires_at ?? 0;

        revision = accounts.readRevision();
        until = Math.min(now + RECHECK_MS, expires);

        return now < until;
      }

      return isActive() ? { player, isActive } : null;
    },
    readName(id) {
      return (
        database.select({ name: user.name }).from(user).where(eq(user.id, id)).get()?.name ?? null
      );
    },
  };
}
