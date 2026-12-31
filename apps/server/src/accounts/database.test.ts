import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { MEMORY, openDatabase } from "./database";
import * as tables from "./tables";
import { MIGRATIONS } from "./test-accounts";

const moment = new Date("2026-01-01T00:00:00Z");

const ana = {
  id: "ana",
  name: "Ana",
  username: "ana",
  email: "ana@example.com",
  createdAt: moment,
  updatedAt: moment,
};

test("creates the folder and the tables, and keeps the accounts when it opens again", async () => {
  const folder = await mkdtemp(join(tmpdir(), "nelcota-accounts-"));
  const file = join(folder, "new", "nelcota.sqlite");
  const first = openDatabase(file, MIGRATIONS);

  first.insert(tables.user).values(ana).run();
  first.$client.close();

  const again = openDatabase(file, MIGRATIONS);

  expect(again.select().from(tables.user).all()).toMatchObject([{ username: "ana" }]);

  again.$client.close();
  Bun.gc(true); // Windows keeps the file busy until the last query is collected
  await rm(folder, { recursive: true });
});

test("a session never exists without its person", () => {
  const database = openDatabase(MEMORY, MIGRATIONS);
  const session = {
    id: "session",
    token: "token",
    userId: "nobody",
    expiresAt: moment,
    createdAt: moment,
    updatedAt: moment,
  };

  expect(() => database.insert(tables.session).values(session).run()).toThrow();

  database.$client.close();
});

test("what somebody chose and paid for goes with a hero that changes its name", async () => {
  const database = openDatabase(MEMORY, MIGRATIONS);
  const { $client } = database;

  database.insert(tables.user).values(ana).run();
  $client.run("insert into preference (user_id, hero) values ('ana', 'gravityMage')");
  $client.run(
    "insert into upgrade (user_id, hero, move, level) values ('ana', 'gravityMage', 'dash', 3)",
  );
  $client.run(await Bun.file(join(MIGRATIONS, "0010_rename_engraver.sql")).text());
  $client.run(await Bun.file(join(MIGRATIONS, "0011_rename_paper_angel.sql")).text());

  expect($client.query("select hero from preference").all()).toEqual([{ hero: "paperAngel" }]);
  expect($client.query("select hero, move, level from upgrade").all()).toEqual([
    { hero: "paperAngel", move: "dash", level: 3 },
  ]);

  $client.close();
});
