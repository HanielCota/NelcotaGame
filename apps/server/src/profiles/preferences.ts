import { type PreferenceChange, type Preferences, readPreferences } from "@nelcota/protocol";
import { eq } from "drizzle-orm";

import type { AccountsDatabase } from "../accounts/database";
import { preference } from "./tables";

/** What each person chose, by the id of their account. */
export interface PreferenceBook {
  read: (player: string) => Preferences;
  /** Changes only what is in it. */
  change: (player: string, change: PreferenceChange) => void;
}

export function createPreferenceBook(database: AccountsDatabase): PreferenceBook {
  return {
    read: (player) =>
      readPreferences(
        database.select().from(preference).where(eq(preference.userId, player)).get(),
      ),
    change(player, change) {
      // Without a field there is nothing to write, and SQL has no words for it.
      if (Object.keys(change).length === 0) {
        return;
      }

      database
        .insert(preference)
        .values({ userId: player, ...change })
        .onConflictDoUpdate({ target: preference.userId, set: change })
        .run();
    },
  };
}
