import { eq } from "drizzle-orm";

import type { Players } from "../players";
import type { Accounts } from "./accounts";
import type { AccountsDatabase } from "./database";
import { user } from "./tables";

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
