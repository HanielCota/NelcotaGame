import { eq } from "drizzle-orm";

import type { Accounts } from "./accounts";
import type { AccountsDatabase } from "./database";
import { user } from "./tables";

/** Who may play. Only the accounts know it, and the rooms ask here. */
export interface Players {
  /** The id of the account that the request is signed in to. Null when there is none. */
  find: (request: Request) => Promise<string | null>;
  /** The name of now, which the person may change at any moment. Null after the account was deleted. */
  readName: (id: string) => string | null;
}

/** Everybody who is signed in to an account may play. */
export function createAccountPlayers(accounts: Accounts, database: AccountsDatabase): Players {
  return {
    async find({ headers }) {
      const session = await accounts.api.getSession({
        headers,
        query: { disableRefresh: true }, // a WebSocket could not give the new cookie to the page
      });

      return session?.user.id ?? null;
    },
    readName(id) {
      return (
        database.select({ name: user.name }).from(user).where(eq(user.id, id)).get()?.name ?? null
      );
    },
  };
}
