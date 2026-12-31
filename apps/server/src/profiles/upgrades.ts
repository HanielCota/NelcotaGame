import {
  HEROES,
  type HeroKind,
  type Levels,
  NO_LEVELS,
  priceOfLevel,
  UPGRADED_MOVES,
} from "@nelcota/game";
import type { HeroLevels, UpgradeOrder } from "@nelcota/protocol";
import { and, eq, inArray, sql } from "drizzle-orm";

import type { AccountsDatabase } from "../accounts/database";
import { upgrade } from "./tables";
import { spend } from "./wallets";

/** Why nothing was bought: a level before it is missing, or the coins are. */
export type UpgradeRefusal = "tooFar" | "tooExpensive";

/** What each person made better with their coins, by the id of their account. */
export interface Upgrades {
  read: (player: string) => HeroLevels;
  readHero: (player: string, hero: HeroKind) => Levels;
  /**
   * Null when the person has the level at the end. An order that arrives twice is paid once, because
   * it says which level it wants.
   */
  buy: (player: string, order: UpgradeOrder) => UpgradeRefusal | null;
}

/** Prepare the queries once. Only the full profile needs the moves of every hero. */
function prepareLevels(database: AccountsDatabase): Pick<Upgrades, "read" | "readHero"> {
  const owned = and(
    eq(upgrade.userId, sql.placeholder("player")),
    inArray(upgrade.move, UPGRADED_MOVES),
  );
  const all = database
    .select({ hero: upgrade.hero, move: upgrade.move, level: upgrade.level })
    .from(upgrade)
    .where(and(owned, inArray(upgrade.hero, HEROES)))
    .limit(HEROES.length * UPGRADED_MOVES.length)
    .prepare();
  const one = database
    .select({ move: upgrade.move, level: upgrade.level })
    .from(upgrade)
    .where(and(owned, eq(upgrade.hero, sql.placeholder("hero"))))
    .limit(UPGRADED_MOVES.length)
    .prepare();

  return {
    readHero(player, hero) {
      const levels = { ...NO_LEVELS };

      for (const { move, level } of one.all({ player, hero })) {
        levels[move] = level;
      }

      return levels;
    },
    read(player) {
      const levels = {
        swordswoman: { ...NO_LEVELS },
        iceArcher: { ...NO_LEVELS },
        vampireMaid: { ...NO_LEVELS },
        eclipseMage: { ...NO_LEVELS },
        bonfireMage: { ...NO_LEVELS },
        gravityMage: { ...NO_LEVELS },
        leafSwordsman: { ...NO_LEVELS },
        stormRunner: { ...NO_LEVELS },
      };

      for (const { hero, move, level } of all.all({ player })) {
        levels[hero][move] = level;
      }

      return levels;
    },
  };
}

export function createUpgrades(database: AccountsDatabase): Upgrades {
  return {
    ...prepareLevels(database),
    buy: (player, { hero, move, level }) =>
      database.transaction(
        (transaction) => {
          const current =
            transaction
              .select({ level: upgrade.level })
              .from(upgrade)
              .where(
                and(eq(upgrade.userId, player), eq(upgrade.hero, hero), eq(upgrade.move, move)),
              )
              .get()?.level ?? 0;

          if (current >= level) {
            return null;
          }

          const price = priceOfLevel(move, level);

          if (price === null || current + 1 !== level) {
            return "tooFar";
          }

          if (!spend(transaction, player, price)) {
            return "tooExpensive";
          }

          transaction
            .insert(upgrade)
            .values({ userId: player, hero, move, level })
            .onConflictDoUpdate({
              target: [upgrade.userId, upgrade.hero, upgrade.move],
              set: { level },
            })
            .run();

          return null;
        },
        { behavior: "immediate" },
      ),
  };
}
