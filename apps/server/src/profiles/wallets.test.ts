import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { MAX_COINS } from "@nelcota/protocol";
import { eq } from "drizzle-orm";

import { type AccountsDatabase, MEMORY, openDatabase } from "../accounts/database";
import { user } from "../accounts/tables";
import { MIGRATIONS } from "../accounts/test-accounts";
import { Payments } from "./payments";
import { wallet } from "./tables";
import { createWallets } from "./wallets";

const MOMENT = new Date("2026-01-01T00:00:00Z");

let database: AccountsDatabase;

function addPerson(to: AccountsDatabase, id: string): void {
  to.insert(user)
    .values({
      id,
      name: id,
      username: id,
      email: `${id}@example.com`,
      createdAt: MOMENT,
      updatedAt: MOMENT,
    })
    .run();
}

beforeEach(() => {
  database = openDatabase(MEMORY, MIGRATIONS);
  addPerson(database, "ana");
  addPerson(database, "bia");
});

afterEach(() => {
  database.$client.close();
});

test("the coins of each one add up, and the others keep theirs", () => {
  const wallets = createWallets(database);

  expect(wallets.read("ana")).toBe(0);
  expect(wallets.pay(new Map([["ana", 5]]))).toEqual(new Map([["ana", 5]]));
  expect(
    wallets.pay(
      new Map([
        ["ana", 3],
        ["bia", 2],
      ]),
    ),
  ).toEqual(
    new Map([
      ["ana", 8],
      ["bia", 2],
    ]),
  );
  expect([wallets.read("ana"), wallets.read("bia")]).toEqual([8, 2]);
});

test("a full wallet stays full, and the database refuses a wrong one", () => {
  const wallets = createWallets(database);

  wallets.pay(new Map([["ana", MAX_COINS - 1]]));

  expect(wallets.pay(new Map([["ana", 50]])).get("ana")).toBe(MAX_COINS);
  expect(() => database.update(wallet).set({ coins: -1 }).run()).toThrow();
});

test("an account that was deleted takes its coins, and receives nothing after", () => {
  const wallets = createWallets(database);

  wallets.pay(new Map([["ana", 5]]));
  database.delete(user).where(eq(user.id, "ana")).run();

  const paid = wallets.pay(
    new Map([
      ["ana", 5],
      ["bia", 5],
    ]),
  );

  expect(paid).toEqual(new Map([["bia", 5]]));
  expect(database.select().from(wallet).all()).toEqual([{ userId: "bia", coins: 5 }]);
});

test("the coins are there when the server opens again", async () => {
  const folder = await mkdtemp(join(tmpdir(), "nelcota-coins-"));
  const file = join(folder, "nelcota.sqlite");
  const first = openDatabase(file, MIGRATIONS);

  addPerson(first, "ana");
  createWallets(first).pay(new Map([["ana", 7]]));
  first.$client.close();

  const again = openDatabase(file, MIGRATIONS);

  expect(createWallets(again).read("ana")).toBe(7);

  again.$client.close();
  Bun.gc(true); // Windows keeps the file busy until the last query is collected
  await rm(folder, { recursive: true });
});

test("the prizes wait and are written together, and stay owed when the write fails", () => {
  const wallets = createWallets(database);
  const pay = mock(wallets.pay).mockImplementationOnce(() => {
    throw new Error("The disk is full.");
  });
  const payments = new Payments({ ...wallets, pay });

  payments.promise(["ana", "bia"], 2);
  payments.promise(["ana"], 3);

  expect(() => payments.settle()).toThrow("The disk is full.");
  expect(payments.settle().get("ana")).toBe(5);
  expect(payments.settle().size).toBe(0); // nobody is paid twice
  expect(wallets.read("bia")).toBe(2);
});

test("shutdown retries a transient failure before returning", async () => {
  const wallets = createWallets(database);
  const pay = mock(wallets.pay).mockImplementationOnce(() => {
    throw new Error("Busy");
  });
  const payments = new Payments({ ...wallets, pay });

  payments.promise(["ana"], 25);
  await payments.finish();
  expect(pay).toHaveBeenCalledTimes(2);
  expect(wallets.read("ana")).toBe(25);
});

test("shutdown reports a permanent failure and the next start recovers once", async () => {
  const wallets = createWallets(database);
  const pay = mock(() => {
    throw new Error("Failed");
  });
  const payments = new Payments({ ...wallets, pay });

  payments.promise(["ana"], 25);
  await expect(payments.finish()).rejects.toThrow("Failed");
  expect(pay).toHaveBeenCalledTimes(3);
  expect(wallets.read("ana")).toBe(0);
  expect(createWallets(database).read("ana")).toBe(25);
  expect(createWallets(database).read("ana")).toBe(25);
});
