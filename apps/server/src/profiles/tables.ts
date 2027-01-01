import { CAJUINA, type HeroKind } from "@nelcota/game";
import { MAX_COINS } from "@nelcota/protocol";
import { sql } from "drizzle-orm";
import { check, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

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
  hasFps: choice("has_fps"),
  hasPing: choice("has_ping"),
  /** In percent. Who reads it checks if it is still one of the sizes. */
  hudSize: integer("hud_size"),
  quality: text("quality"),
  hasTeamEffects: choice("has_team_effects"),
  hasShadows: choice("has_shadows"),
  hasDecoration: choice("has_decoration"),
  /** In percent, as the size. */
  sharpness: integer("sharpness"),
  /** Pictures in a second. Zero is without a limit. */
  frameLimit: integer("frame_limit"),
  /** In percent, as the size. */
  musicVolume: integer("music_volume"),
  soundVolume: integer("sound_volume"),
});

export const wallet = sqliteTable(
  "wallet",
  {
    userId: owner(),
    coins: integer("coins").notNull(),
  },
  ({ coins }) => [check("wallet_coins", sql`${coins} between 0 and ${sql.raw(String(MAX_COINS))}`)],
);

/** A failed final payment, claimed atomically the next time the server starts. */
export const pendingPrize = sqliteTable("pending_prize", {
  userId: owner(),
  coins: integer("coins").notNull(),
});

/**
 * What people paid for while coins made a move better. Nothing reads it now, and it only stays here so
 * that a new migration does not delete it.
 */
export const upgrade = sqliteTable(
  "upgrade",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    hero: text("hero").$type<HeroKind>().notNull(),
    move: text("move").notNull(),
    level: integer("level").notNull(),
  },
  ({ userId, hero, move, level }) => [
    primaryKey({ columns: [userId, hero, move] }),
    check("upgrade_level", sql`${level} between 1 and 5`),
  ],
);

/** The clothes that somebody bought. */
export const outfit = sqliteTable(
  "outfit",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Clothes come and go with the game, so who reads it checks if these ones still exist. */
    name: text("name").notNull(),
    isWorn: integer("is_worn", { mode: "boolean" }).notNull(),
  },
  ({ userId, name }) => [primaryKey({ columns: [userId, name] })],
);

/** What is used up during the matches. */
export const bag = sqliteTable(
  "bag",
  {
    userId: owner(),
    drinks: integer("drinks").notNull(),
    purchases: integer("purchases").notNull().default(0),
  },
  ({ drinks }) => [
    check("bag_drinks", sql`${drinks} between 0 and ${sql.raw(String(CAJUINA.most))}`),
  ],
);
