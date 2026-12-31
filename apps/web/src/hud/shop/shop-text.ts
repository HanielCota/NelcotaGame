import { CAJUINA, type HeroKind, OUTFIT_GOODS, type OutfitName } from "@nelcota/game";

import cajuina from "../../../assets/goods/cajuina.webp";
import { HERO_LOOKS } from "../heroes/hero-looks";
import { OUTFIT_LOOKS } from "../heroes/outfit-looks";
import { describeAmount } from "../numbers";

/** One thing on the counter. */
export type Good = OutfitName | "cajuina";

/** What the person bought, and still has. */
interface Goods {
  readonly drinks: number;
  readonly purchases: number;
  readonly outfits: readonly OutfitName[];
  readonly worn: Readonly<Record<HeroKind, OutfitName | null>>;
}

/** What the person wants to have. */
export type Order =
  | { kind: "outfit"; outfit: OutfitName }
  | { kind: "wear"; hero: HeroKind; outfit: OutfitName | null }
  | { kind: "drinks"; count: number; purchase: number };

export interface ShopView {
  readonly goods: Goods;
  readonly coins: number;
  /** An order is on its way to the server. */
  readonly isPaying: boolean;
}

/** What the person may do now with one thing. */
export interface Offer {
  /** Null when there is nothing to do. */
  readonly deed: { readonly text: string; readonly order: Order } | null;
  /** Null for what is already theirs. */
  readonly price: number | null;
  /** On its card, instead of the price. */
  readonly state: string | null;
  readonly note: string;
}

interface GoodLook {
  readonly name: string;
  readonly about: string;
  readonly art: string;
  readonly color: string;
}

export function lookOf(good: Good): GoodLook {
  if (good === "cajuina") {
    return {
      name: "Cajuína",
      about: `Recupera ${CAJUINA.heals} de vida no meio da luta, uma vez a cada ${CAJUINA.waitSeconds} segundos. Cabem ${CAJUINA.most} na bolsa.`,
      art: cajuina,
      color: "var(--uncommon)",
    };
  }

  const { article, role } = HERO_LOOKS[OUTFIT_GOODS[good].hero];

  return { ...OUTFIT_LOOKS[good], about: `Roupa d${article} ${role}` };
}

function describeMissing(price: number, coins: number): string {
  const missing = price - coins;

  if (missing <= 0) {
    return "";
  }

  return missing === 1 ? "Falta 1 moeda." : `Faltam ${describeAmount(missing)} moedas.`;
}

function offerDrink({ goods, coins }: ShopView): Offer {
  const { drinks } = goods;

  if (drinks >= CAJUINA.most) {
    return { deed: null, price: null, state: "Bolsa cheia", note: "A bolsa está cheia." };
  }

  const { price } = CAJUINA;

  return {
    deed: {
      text: "Comprar",
      order: { kind: "drinks", count: drinks + 1, purchase: goods.purchases + 1 },
    },
    price,
    state: null,
    note: `Você tem ${drinks} na bolsa. ${describeMissing(price, coins)}`.trim(),
  };
}

export function offerOf(good: Good, view: ShopView): Offer {
  if (good === "cajuina") {
    return offerDrink(view);
  }

  const { goods, coins } = view;
  const { hero, price } = OUTFIT_GOODS[good];

  if (!goods.outfits.includes(good)) {
    return {
      deed: { text: "Comprar", order: { kind: "outfit", outfit: good } },
      price,
      state: null,
      note: describeMissing(price, coins),
    };
  }

  if (goods.worn[hero] === good) {
    return {
      deed: { text: "Tirar", order: { kind: "wear", hero, outfit: null } },
      price: null,
      state: "Em uso",
      note: "",
    };
  }

  return {
    deed: { text: "Usar", order: { kind: "wear", hero, outfit: good } },
    price: null,
    state: "Sua",
    note: "",
  };
}

/** If the person has what this order asked for. */
export function isServed(order: Order, { purchases, outfits, worn }: Goods): boolean {
  switch (order.kind) {
    case "outfit":
      return outfits.includes(order.outfit);
    case "wear":
      return worn[order.hero] === order.outfit;
    case "drinks":
      return purchases >= order.purchase;
  }
}

/** The hero at the start of a sentence. */
function startWith(hero: HeroKind): string {
  const { article, role } = HERO_LOOKS[hero];

  return `${article.toUpperCase()} ${role}`;
}

/** What the shop says after it. */
export function describeServed(order: Order): string {
  switch (order.kind) {
    case "outfit": {
      const { hero } = OUTFIT_GOODS[order.outfit];

      return `Roupa comprada. ${startWith(hero)} já está com ela.`;
    }

    case "wear": {
      const who = startWith(order.hero);

      return order.outfit === null
        ? `${who} voltou para a roupa de sempre.`
        : `${who} trocou de roupa.`;
    }

    case "drinks":
      return "Cajuína comprada.";
  }
}

export const NOT_SERVED = "Não deu certo agora. Tente de novo.";
