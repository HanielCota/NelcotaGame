import { MAX_COINS } from "@nelcota/protocol";
import { and, eq, gte, sql } from "drizzle-orm";

import type { AccountsDatabase } from "../accounts/database";
import { user } from "../accounts/tables";
import { pendingPrize, wallet } from "./tables";

/** The coins of each person, by the id of their account. Only the server puts coins in them. */
export interface Wallets {
  read: (player: string) => number;
  /** Records an unpaid batch for recovery on startup. */
  defer: (prizes: ReadonlyMap<string, number>) => void;
  /** Gives these coins to each one, all or nobody. Tells how many each one has now. */
  pay: (prizes: ReadonlyMap<string, number>) => Map<string, number>;
}

/** Gives coins to one person, or to nobody when the account was deleted during the match. */
function preparePayment(
  database: AccountsDatabase,
): (player: string, coins: number) => number | undefined {
  const payment = database
    .insert(wallet)
    .select(
      database
        .select({ userId: user.id, coins: sql<number>`${sql.placeholder("coins")}`.as("coins") })
        .from(user)
        .where(eq(user.id, sql.placeholder("player"))),
    )
    .onConflictDoUpdate({
      target: wallet.userId,
      // The database adds, so two matches of the same person never lose coins of each other.
      set: { coins: sql`min(${wallet.coins} + excluded.coins, ${MAX_COINS})` },
    })
    .returning({ coins: wallet.coins })
    .prepare();

  return (player, coins) => payment.get({ player, coins })?.coins;
}

/**
 * Takes the price of something, for who gives it in the same transaction. False when there are not
 * enough coins, and then none is taken.
 */
export function spend(
  database: Pick<AccountsDatabase, "update">,
  player: string,
  price: number,
): boolean {
  const left = database
    .update(wallet)
    .set({ coins: sql`${wallet.coins} - ${price}` })
    .where(and(eq(wallet.userId, player), gte(wallet.coins, price)))
    .returning({ coins: wallet.coins })
    .get();

  return left !== undefined;
}

export function createWallets(database: AccountsDatabase): Wallets {
  const payOne = preparePayment(database);

  database.transaction(
    () => {
      for (const { userId, coins } of database.select().from(pendingPrize).all()) {
        payOne(userId, coins);
      }

      database.delete(pendingPrize).run();
    },
    { behavior: "immediate" },
  );

  return {
    defer(prizes) {
      database.transaction(
        () => {
          for (const [player, coins] of prizes) {
            database
              .insert(pendingPrize)
              .select(
                database
                  .select({ userId: user.id, coins: sql<number>`${coins}`.as("coins") })
                  .from(user)
                  .where(eq(user.id, player)),
              )
              .onConflictDoUpdate({
                target: pendingPrize.userId,
                set: { coins: sql`${pendingPrize.coins} + excluded.coins` },
              })
              .run();
          }
        },
        { behavior: "immediate" },
      );
    },
    read: (player) =>
      database.select({ coins: wallet.coins }).from(wallet).where(eq(wallet.userId, player)).get()
        ?.coins ?? 0,
    pay: (prizes) =>
      database.transaction(
        () => {
          const paid = new Map<string, number>();

          for (const [player, prize] of prizes) {
            const coins = payOne(player, prize);

            if (coins !== undefined) {
              paid.set(player, coins);
            }
          }

          return paid;
        },
        { behavior: "immediate" },
      ),
  };
}
