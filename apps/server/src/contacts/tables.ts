import { sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { user } from "../accounts/tables";

/* After a change here, run `bun run db:generate`. */

const person = (name: string) =>
  text(name)
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

/** Two friends, or somebody who asked and the one who did not answer yet. */
export const friendship = sqliteTable(
  "friendship",
  {
    /** The smaller id goes first, so two people never have more than one line. */
    firstId: person("first_id"),
    secondId: person("second_id"),
    /** Only the other one accepts. */
    askerId: text("asker_id").notNull(),
    isAccepted: integer("is_accepted", { mode: "boolean" }).default(false).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.firstId, table.secondId] }),
    index("friendship_second_id_index").on(table.secondId),
    check("friendship_order", sql`${table.firstId} < ${table.secondId}`),
    check("friendship_asker", sql`${table.askerId} in (${table.firstId}, ${table.secondId})`),
  ],
);
