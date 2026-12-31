import { expect, test } from "bun:test";

import { describeServed, isServed, lookOf, offerOf, type ShopView } from "./shop-text";

const NEW: ShopView = {
  goods: {
    drinks: 0,
    purchases: 0,
    outfits: [],
    worn: {
      swordswoman: null,
      iceArcher: null,
      vampireMaid: null,
      eclipseMage: null,
      bonfireMage: null,
      gravityMage: null,
      leafSwordsman: null,
      stormRunner: null,
    },
  },
  coins: 599,
  isPaying: false,
};
const DRESSED: ShopView = {
  ...NEW,
  goods: {
    drinks: 3,
    purchases: 3,
    outfits: ["saoJoao", "mandacaru"],
    worn: {
      swordswoman: "saoJoao",
      iceArcher: null,
      vampireMaid: null,
      eclipseMage: null,
      bonfireMage: null,
      gravityMage: null,
      leafSwordsman: null,
      stormRunner: null,
    },
  },
};

test("what is not theirs has a price, and says how many coins are missing", () => {
  expect(offerOf("pitanga", NEW)).toMatchObject({ price: 600, note: "Falta 1 moeda." });
  expect(offerOf("asaBranca", NEW).note).toBe("Faltam 301 moedas.");
  expect(offerOf("cajuina", NEW)).toMatchObject({
    deed: { text: "Comprar", order: { kind: "drinks", count: 1, purchase: 1 } },
    note: "Você tem 0 na bolsa.",
  });
});

test("clothes that are theirs are put on or taken off for nothing", () => {
  expect(offerOf("saoJoao", DRESSED)).toMatchObject({
    deed: { text: "Tirar", order: { kind: "wear", hero: "swordswoman", outfit: null } },
    price: null,
    state: "Em uso",
  });
  expect(offerOf("mandacaru", DRESSED)).toMatchObject({
    deed: { text: "Usar", order: { kind: "wear", hero: "swordswoman", outfit: "mandacaru" } },
    state: "Sua",
  });
});

test("a full bag takes no other drink", () => {
  expect(offerOf("cajuina", DRESSED)).toMatchObject({ deed: null, state: "Bolsa cheia" });
});

test("the shop speaks of Niri as a man", () => {
  expect(lookOf("carcara").about).toBe("Roupa do Niri");
  expect(lookOf("pitanga").about).toBe("Roupa da Arqueira");
  expect(describeServed({ kind: "outfit", outfit: "luarDoSertao" })).toBe(
    "Roupa comprada. O Niri já está com ela.",
  );
  expect(describeServed({ kind: "wear", hero: "gravityMage", outfit: "reiDoCangaco" })).toBe(
    "O Niri trocou de roupa.",
  );
});

test("an order is done when the person has what it asked for", () => {
  const takeOff = { kind: "wear", hero: "swordswoman", outfit: null } as const;

  expect(isServed(takeOff, DRESSED.goods)).toBe(false);
  expect(isServed(takeOff, NEW.goods)).toBe(true);
  expect(isServed({ kind: "outfit", outfit: "pitanga" }, DRESSED.goods)).toBe(false);
  expect(isServed({ kind: "drinks", count: 2, purchase: 2 }, DRESSED.goods)).toBe(true);
  expect(describeServed(takeOff)).toBe("A Espadachim voltou para a roupa de sempre.");
});
