import { expect, mock, spyOn, test } from "bun:test";

import { NO_LEVELS } from "@nelcota/game";
import { type Profile, readPreferences } from "@nelcota/protocol";

import * as counter from "../../hud/coins/coin-counter";
import * as shop from "../../hud/shop/shop-page";
import * as upgrades from "../../hud/upgrades/upgrades-page";
import { Belongings } from "./belongings";

const initial: Profile = {
  coins: 10,
  goods: {
    drinks: 1,
    purchases: 1,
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
  levels: {
    swordswoman: NO_LEVELS,
    iceArcher: NO_LEVELS,
    vampireMaid: NO_LEVELS,
    eclipseMage: NO_LEVELS,
    bonfireMage: NO_LEVELS,
    gravityMage: NO_LEVELS,
    leafSwordsman: NO_LEVELS,
    stormRunner: NO_LEVELS,
  },
  preferences: readPreferences(),
};

test("a balance update keeps an inventory read alive, but switching accounts cancels it", async () => {
  const show = mock<shop.ShopPage["show"]>();
  using coins = spyOn(counter, "showCoins").mockImplementation(() => {});
  using store = spyOn(shop, "createShopPage").mockReturnValue({ show, tell: mock() });
  using moves = spyOn(upgrades, "createUpgradesPage").mockReturnValue({
    show: mock(),
    tell: mock(),
  });
  const line = {
    follow: mock(),
    read: () => Promise.resolve({ ...initial, goods: { ...initial.goods, drinks: 0 } }),
    save: () => Promise.resolve(true),
    improve: () => Promise.resolve(null),
    order: () => Promise.resolve(null),
  };
  const bag = new Belongings(line, "swordswoman", mock());

  bag.show(initial);

  const refresh = bag.refresh();

  bag.showCoins(25);
  await refresh;
  expect(coins).toHaveBeenLastCalledWith(25);
  expect(show.mock.calls.at(-1)?.[0]).toMatchObject({ coins: 25, goods: { drinks: 0 } });

  const stale = bag.refresh();

  bag.show({ ...initial, coins: 90 });
  await stale;
  expect(show.mock.calls.at(-1)?.[0]).toMatchObject({ coins: 90, goods: { drinks: 1 } });
  expect(store).toHaveBeenCalledTimes(1);
  expect(moves).toHaveBeenCalledTimes(1);
});
