import { MAX_COINS } from "@nelcota/protocol";
import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { user } from "../accounts/tables";

/* After a change here, run `bun run db:generate`. */

const owner = () =>
  text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" });

const choice = (name: string) => integer(name, { mode: "boolean" });

/** What each person chose. Null is for what they never chose. */
export const preference = sqliteTable("preference", {
  userId: owner(),
  /** Heroes come and go with the game, so who reads it checks if this one still exists. */
  hero: text("hero"),
  hasLearnedSteps: choice("has_learned_steps"),
  hasShake: choice("has_shake"),
  hasNumbers: choice("has_numbers"),
  hasBigCursor: choice("has_big_cursor"),
  quality: text("quality"),
});

export const wallet = sqliteTable(
  "wallet",
  {
    userId: owner(),
    coins: integer("coins").notNull(),
  },
  ({ coins }) => [check("wallet_coins", sql`${coins} between 0 and ${sql.raw(String(MAX_COINS))}`)],
);
