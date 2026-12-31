import { afterEach, beforeEach, describe, expect, test } from "bun:test";

import { headingTo, STANDING } from "@nelcota/game";
import { type Goods, readProfile, SHOP_PATH } from "@nelcota/protocol";

import {
  PASSWORD,
  signUp,
  startTestServer,
  type TestServer,
  type TestVisitor,
} from "../accounts/test-accounts";
import { NOW } from "../rooms/test-fighter";
import { TestPage } from "../test-page";
import { createShop } from "./shop";
import { bag, outfit, wallet } from "./tables";
import { createWallets } from "./wallets";

const PITANGA = { kind: "outfit", outfit: "pitanga" } as const;
const ONE_DRINK = { kind: "drinks", count: 1, purchase: 1 } as const;
const JOIN = {
  kind: "join",
  room: null,
  ticket: null,
  place: "ranch",
  hero: "iceArcher",
  isAlone: true,
} as const;
const NOTHING: Goods = {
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
};

let server: TestServer;

beforeEach(() => {
  server = startTestServer();
});

afterEach(async () => {
  await server.stop();
});

function idOf(name: string): string {
  const account = server.database.$client
    .query<{ id: string }, [string]>("select id from user where name = ?")
    .get(name);

  return account?.id ?? "";
}

/** Somebody with an account and with these coins. */
async function signUpWith(coins: number, name = "Ana"): Promise<TestVisitor> {
  const visitor = await signUp(server, name);

  createWallets(server.database).pay(new Map([[idOf(name), coins]]));

  return visitor;
}

async function send(
  cookie: string,
  wanted: unknown,
  {
    origin = server.url.origin,
    method = "POST",
  }: { origin?: string; method?: "POST" | "PUT" } = {},
): Promise<Response> {
  return await fetch(new URL(SHOP_PATH, server.url), {
    method,
    headers: { cookie, origin },
    body: JSON.stringify(wanted),
    signal: AbortSignal.timeout(5000),
  });
}

async function order({ cookie }: TestVisitor, wanted: unknown): Promise<unknown> {
  const answer = await send(cookie, wanted);
  const text = await answer.text();
  const profile = readProfile(text);

  return profile === null
    ? { status: answer.status, code: /"code":"(\w+)"/.exec(text)?.[1] }
    : { coins: profile.coins, goods: profile.goods };
}

describe("the clothes", () => {
  test("are paid once, put on at once and changed for nothing", async () => {
    const ana = await signUpWith(1600);
    const pitanga = { ...NOTHING, outfits: ["pitanga"] };
    const worn = {
      ...pitanga,
      worn: {
        swordswoman: null,
        iceArcher: "pitanga",
        vampireMaid: null,
        eclipseMage: null,
        bonfireMage: null,
        gravityMage: null,
        leafSwordsman: null,
        stormRunner: null,
      },
    };

    expect(await order(ana, PITANGA)).toEqual({ coins: 1000, goods: worn });
    expect(await order(ana, PITANGA)).toEqual({ coins: 1000, goods: worn });
    expect(await order(ana, { kind: "wear", hero: "iceArcher", outfit: null })).toEqual({
      coins: 1000,
      goods: pitanga,
    });
    expect(await order(ana, { kind: "wear", hero: "iceArcher", outfit: "pitanga" })).toEqual({
      coins: 1000,
      goods: worn,
    });
  });

  test("new ones take the place of the last ones of the same hero only", async () => {
    const ana = await signUpWith(3000);

    await order(ana, PITANGA);
    await order(ana, { kind: "outfit", outfit: "saoJoao" });

    expect(await order(ana, { kind: "outfit", outfit: "asaBranca" })).toMatchObject({
      coins: 600,
      goods: { worn: { swordswoman: "saoJoao", iceArcher: "asaBranca" } },
    });
  });

  test("are not put on without buying, nor on another hero", async () => {
    const [ana, bia] = [await signUpWith(600), await signUpWith(600, "Bia")];
    const refused = { status: 409, code: "NOT_OWNED" };

    await order(ana, PITANGA);

    expect(await order(bia, { kind: "wear", hero: "iceArcher", outfit: "pitanga" })).toEqual(
      refused,
    );
    expect(await order(ana, { kind: "wear", hero: "swordswoman", outfit: "pitanga" })).toEqual(
      refused,
    );
  });

  test("that left the game are not shown", async () => {
    const ana = await signUpWith(600);

    server.database
      .insert(outfit)
      .values({ userId: idOf("Ana"), name: "constructor", isWorn: true })
      .run();

    expect(await order(ana, { kind: "wear", hero: "iceArcher", outfit: null })).toEqual({
      coins: 600,
      goods: NOTHING,
    });
  });
});

describe("the drinks", () => {
  test("are paid one by one until the bag is full, and once for each order", async () => {
    const ana = await signUpWith(200);
    const twice = await Promise.all([order(ana, ONE_DRINK), order(ana, ONE_DRINK)]);

    expect(twice).toEqual([
      { coins: 140, goods: { ...NOTHING, drinks: 1, purchases: 1 } },
      { coins: 140, goods: { ...NOTHING, drinks: 1, purchases: 1 } },
    ]);
    expect(await order(ana, { kind: "drinks", count: 3, purchase: 3 })).toEqual({
      status: 409,
      code: "TOO_FAR",
    });

    await order(ana, { kind: "drinks", count: 2, purchase: 2 });

    expect(await order(ana, { kind: "drinks", count: 3, purchase: 3 })).toMatchObject({
      coins: 20,
    });
    expect((await send(ana.cookie, { kind: "drinks", count: 4, purchase: 4 })).status).toBe(400);
  });

  test("replaying a purchase after consumption does not refill or charge again", async () => {
    const ana = await signUpWith(200);
    const shop = createShop(server.database);

    await order(ana, ONE_DRINK);
    expect(shop.drink(idOf("Ana"))).toBe(0);
    expect(await order(ana, ONE_DRINK)).toMatchObject({
      coins: 140,
      goods: { drinks: 0, purchases: 1 },
    });
    expect(await order(ana, { ...ONE_DRINK, purchase: 2 })).toMatchObject({
      coins: 80,
      goods: { drinks: 1, purchases: 2 },
    });
  });

  test("nobody drinks more than they have", async () => {
    const ana = await signUpWith(60);
    const shop = createShop(server.database);

    await order(ana, ONE_DRINK);

    expect([shop.drink(idOf("Ana")), shop.drink(idOf("Ana")), shop.drink("nobody")]).toEqual([
      0,
      null,
      null,
    ]);
    expect(server.database.select().from(bag).get()?.drinks).toBe(0);
  });
});

test("what was bought goes to the match, and a whole body does not spend it", async () => {
  const ana = await signUpWith(660);

  await order(ana, PITANGA);
  await order(ana, ONE_DRINK);

  await using page = new TestPage(server.url, { cookie: ana.cookie });

  await page.send(JOIN);
  expect((await page.next("state")).state.player).toMatchObject({ outfit: "pitanga", drinks: 1 });

  await page.send({ kind: "play", seen: NOW, commands: [{ ...STANDING, wants: ["drink"] }] });
  await page.next("state");

  expect(server.database.select().from(bag).get()?.drinks).toBe(1);
});

/** Beside the dummy of the ranch that strikes who is near. */
const DUMMY = { x: -3.2, z: 41.4 };

test("who is hurt drinks in the match, and the drink leaves the bag of the account", async () => {
  await server.stop();
  server = startTestServer({ readClock: () => performance.now() * 6 });

  const ana = await signUpWith(120);

  await order(ana, ONE_DRINK);
  await order(ana, { kind: "drinks", count: 2, purchase: 2 });

  await using page = new TestPage(server.url, { cookie: ana.cookie });

  await page.send({ ...JOIN, hero: "swordswoman" });

  let drinks = 2;

  while (drinks === 2) {
    // Each command answers to the newest state.
    // eslint-disable-next-line no-await-in-loop -- the reason above
    const { player } = (await page.next("state")).state;
    const heading = headingTo(player, DUMMY);
    const walk = { x: Math.sin(heading), z: Math.cos(heading) };

    ({ drinks } = player);
    // eslint-disable-next-line no-await-in-loop -- the reason above
    await page.send({
      kind: "play",
      seen: NOW,
      commands: [{ ...STANDING, walk, wants: ["drink"] }],
    });
  }

  expect(drinks).toBe(1);
  expect(server.database.select().from(bag).get()?.drinks).toBe(1);
}, 15_000);

describe("the shop refuses", () => {
  test("who is signed out, who comes from another site and another way to ask", async () => {
    const ana = await signUpWith(9000);
    const answers = await Promise.all([
      send("", PITANGA),
      send(ana.cookie, PITANGA, { origin: "https://example.com" }),
      send(ana.cookie, PITANGA, { method: "PUT" }),
    ]);

    expect(answers.map(({ status }) => status)).toEqual([401, 403, 405]);
  });

  test("who has no coins, and leaves everything as it was", async () => {
    const ana = await signUpWith(59);
    const refused = { status: 409, code: "TOO_EXPENSIVE" };

    expect(await order(ana, PITANGA)).toEqual(refused);
    expect(await order(ana, ONE_DRINK)).toEqual(refused);
    expect(server.database.select().from(outfit).all()).toEqual([]);
    expect(server.database.select().from(bag).all()).toEqual([]);
    expect(server.database.select().from(wallet).get()?.coins).toBe(59);
  });

  test.each([
    ["for somebody else", { ...PITANGA, userId: "bia" }],
    ["with its own price", { ...PITANGA, price: 0 }],
    ["of clothes that do not exist", { kind: "outfit", outfit: "constructor" }],
    ["of a drink less", { kind: "drinks", count: -1, purchase: 1 }],
    ["of half a drink", { kind: "drinks", count: 0.5, purchase: 1 }],
    ["of something else", { kind: "coins", count: 1 }],
    ["for nobody", { kind: "wear", outfit: null }],
    ["that is nothing", null],
  ])("an order %s", async (_, wanted) => {
    const ana = await signUpWith(9000);

    expect((await send(ana.cookie, wanted)).status).toBe(400);
    expect(server.database.select().from(wallet).get()?.coins).toBe(9000);
  });
});

test("everything that was bought leaves with the account", async () => {
  const ana = await signUpWith(660);

  await order(ana, PITANGA);
  await order(ana, ONE_DRINK);
  await ana.ask("/delete-user", { password: PASSWORD });

  expect(server.database.select().from(outfit).all()).toEqual([]);
  expect(server.database.select().from(bag).all()).toEqual([]);
});
