import { CAJUINA, type HeroKind, OUTFIT_GOODS, type OutfitName, OUTFITS } from "@nelcota/game";
import type { Goods, ShopOrder } from "@nelcota/protocol";
import { and, eq, gt, inArray, sql } from "drizzle-orm";

import type { AccountsDatabase } from "../accounts/database";
import { bag, outfit } from "./tables";
import { spend } from "./wallets";

/** Why nothing changed: the coins are missing, a drink before it is, or the clothes are not theirs. */
export type ShopRefusal = "tooExpensive" | "tooFar" | "notOwned";

/** The clothes and the drinks of each person, by the id of their account. */
export interface Shop {
  read: (player: string) => Goods;
  /**
   * Null when the person has what they asked for at the end. An order that arrives twice is paid
   * once, because it says how everything should be after it.
   */
  serve: (player: string, order: ShopOrder) => ShopRefusal | null;
  /** Takes one before healing. Null if none was taken, zero if it was the last one. */
  drink: (player: string) => number | null;
}

type Transaction = Parameters<Parameters<AccountsDatabase["transaction"]>[0]>[0];
type Queries = Pick<Transaction, "select" | "update" | "insert">;

function isOutfit(name: string): name is OutfitName {
  return OUTFITS.some((known) => known === name);
}

function outfitsOf(hero: HeroKind): OutfitName[] {
  return OUTFITS.filter((name) => OUTFIT_GOODS[name].hero === hero);
}

function owns(database: Queries, player: string, name: OutfitName): boolean {
  return (
    database
      .select({ name: outfit.name })
      .from(outfit)
      .where(and(eq(outfit.userId, player), eq(outfit.name, name)))
      .get() !== undefined
  );
}

/** Nobody wears two at once. */
function undress(database: Queries, player: string, hero: HeroKind): void {
  database
    .update(outfit)
    .set({ isWorn: false })
    .where(and(eq(outfit.userId, player), inArray(outfit.name, outfitsOf(hero))))
    .run();
}

function buyOutfit(database: Queries, player: string, name: OutfitName): ShopRefusal | null {
  const { hero, price } = OUTFIT_GOODS[name];

  if (owns(database, player, name)) {
    return null;
  }

  if (!spend(database, player, price)) {
    return "tooExpensive";
  }

  undress(database, player, hero);
  database.insert(outfit).values({ userId: player, name, isWorn: true }).run();

  return null;
}

function wear(
  database: Queries,
  player: string,
  { hero, outfit: wanted }: Extract<ShopOrder, { kind: "wear" }>,
): ShopRefusal | null {
  const isTheirs =
    wanted === null || (OUTFIT_GOODS[wanted].hero === hero && owns(database, player, wanted));

  if (!isTheirs) {
    return "notOwned";
  }

  undress(database, player, hero);

  if (wanted !== null) {
    database
      .update(outfit)
      .set({ isWorn: true })
      .where(and(eq(outfit.userId, player), eq(outfit.name, wanted)))
      .run();
  }

  return null;
}

function buyDrink(
  database: Queries,
  player: string,
  { count, purchase }: Extract<ShopOrder, { kind: "drinks" }>,
): ShopRefusal | null {
  const { drinks, purchases } = database.select().from(bag).where(eq(bag.userId, player)).get() ?? {
    drinks: 0,
    purchases: 0,
  };

  // Consumption changes the stock, never the sequence of accepted orders.
  if (purchase <= purchases) {
    return null;
  }

  if (purchase !== purchases + 1 || drinks + 1 !== count) {
    return "tooFar";
  }

  if (!spend(database, player, CAJUINA.price)) {
    return "tooExpensive";
  }

  database
    .insert(bag)
    .values({ userId: player, drinks: count, purchases: purchase })
    .onConflictDoUpdate({ target: bag.userId, set: { drinks: count, purchases: purchase } })
    .run();

  return null;
}

function serveOrder(database: Queries, player: string, order: ShopOrder): ShopRefusal | null {
  switch (order.kind) {
    case "outfit":
      return buyOutfit(database, player, order.outfit);
    case "wear":
      return wear(database, player, order);
    case "drinks":
      return buyDrink(database, player, order);
  }
}

export function createShop(database: AccountsDatabase): Shop {
  const clothes = database
    .select({ name: outfit.name, isWorn: outfit.isWorn })
    .from(outfit)
    .where(and(eq(outfit.userId, sql.placeholder("player")), inArray(outfit.name, OUTFITS)))
    .limit(OUTFITS.length)
    .prepare();
  const supplies = database
    .select({ drinks: bag.drinks, purchases: bag.purchases })
    .from(bag)
    .where(eq(bag.userId, sql.placeholder("player")))
    .prepare();

  return {
    read(player) {
      const outfits = clothes
        .all({ player })
        .flatMap(({ name, isWorn }) => (isOutfit(name) ? [{ name, isWorn }] : []));
      const wornBy = (hero: HeroKind): OutfitName | null =>
        outfits.find(({ name, isWorn }) => isWorn && OUTFIT_GOODS[name].hero === hero)?.name ??
        null;

      return {
        ...(supplies.get({ player }) ?? { drinks: 0, purchases: 0 }),
        outfits: outfits.map(({ name }) => name),
        worn: {
          swordswoman: wornBy("swordswoman"),
          iceArcher: wornBy("iceArcher"),
          vampireMaid: wornBy("vampireMaid"),
          eclipseMage: wornBy("eclipseMage"),
          bonfireMage: wornBy("bonfireMage"),
          gravityMage: wornBy("gravityMage"),
          leafSwordsman: wornBy("leafSwordsman"),
          stormRunner: wornBy("stormRunner"),
        },
      };
    },
    serve: (player, order) =>
      database.transaction((transaction) => serveOrder(transaction, player, order), {
        behavior: "immediate",
      }),
    drink: (player) =>
      database
        .update(bag)
        .set({ drinks: sql`${bag.drinks} - 1` })
        .where(and(eq(bag.userId, player), gt(bag.drinks, 0)))
        .returning({ drinks: bag.drinks })
        .get()?.drinks ?? null,
  };
}
