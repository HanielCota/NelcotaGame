import { type HeroKind, type Levels, NO_LEVELS, priceOfLevel } from "@nelcota/game";
import type { HeroLevels, UpgradeOrder } from "@nelcota/protocol";
import { and, eq } from "drizzle-orm";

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

export function createUpgrades(database: AccountsDatabase): Upgrades {
  function readHero(player: string, hero: HeroKind): Levels {
    const rows = database
      .select({ move: upgrade.move, level: upgrade.level })
      .from(upgrade)
      .where(and(eq(upgrade.userId, player), eq(upgrade.hero, hero)))
      .all();

    return { ...NO_LEVELS, ...Object.fromEntries(rows.map(({ move, level }) => [move, level])) };
  }

  return {
    readHero,
    read(player) {
      return {
        swordswoman: readHero(player, "swordswoman"),
        iceArcher: readHero(player, "iceArcher"),
        vampireMaid: readHero(player, "vampireMaid"),
        eclipseMage: readHero(player, "eclipseMage"),
      };
    },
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
