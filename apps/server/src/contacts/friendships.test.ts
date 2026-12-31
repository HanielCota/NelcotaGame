import { afterEach, beforeEach, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { type AccountsDatabase, MEMORY, openDatabase } from "../accounts/database";
import { user } from "../accounts/tables";
import { MIGRATIONS } from "../accounts/test-accounts";
import { createFriendships, type Friendships } from "./friendships";

const MOMENT = new Date("2026-01-01T00:00:00Z");
const PEOPLE = ["ana", "bia", "caio"];

let database: AccountsDatabase;
let friendships: Friendships;

beforeEach(() => {
  database = openDatabase(MEMORY, MIGRATIONS);
  database
    .insert(user)
    .values(
      PEOPLE.map((id) => ({
        id,
        name: id,
        username: id,
        email: `${id}@example.com`,
        createdAt: MOMENT,
        updatedAt: MOMENT,
      })),
    )
    .run();
  friendships = createFriendships(database);
});

afterEach(() => {
  database.$client.close();
});

function namesOf(me: string): string[] {
  return friendships.list(me).map(({ name }) => name);
}

/** What each one sees of the others, and if they are friends already. */
function readLists(): Record<string, Record<string, boolean>> {
  return Object.fromEntries(
    PEOPLE.map((me) => [
      me,
      Object.fromEntries(friendships.list(me).map(({ id, isAccepted }) => [id, isAccepted])),
    ]),
  );
}

test("the lists of both follow every change, also after they were read", () => {
  expect(readLists()).toEqual({ ana: {}, bia: {}, caio: {} });

  friendships.ask("ana", "bia");
  friendships.ask("caio", "ana");

  expect(readLists()).toEqual({
    ana: { bia: false, caio: false },
    bia: { ana: false },
    caio: { ana: false },
  });

  friendships.accept("bia", "ana");

  expect(readLists()).toEqual({
    ana: { bia: true, caio: false },
    bia: { ana: true },
    caio: { ana: false },
  });

  friendships.remove("bia", "ana");

  expect(readLists()).toEqual({ ana: { caio: false }, bia: {}, caio: { ana: false } });
});

test("a list is read from the database once, until its owner leaves", () => {
  friendships.ask("ana", "bia");
  friendships.list("ana");

  database.update(user).set({ name: "Bia Rosa" }).where(eq(user.id, "bia")).run();

  expect(namesOf("ana")).toEqual(["bia"]);

  friendships.close("ana");

  expect(namesOf("ana")).toEqual(["Bia Rosa"]);
});

test("an account that changed or ended is read again by everybody who has it in the list", () => {
  friendships.ask("ana", "bia");
  friendships.ask("caio", "bia");
  readLists();

  database.update(user).set({ name: "Bia Rosa" }).where(eq(user.id, "bia")).run();
  friendships.renew("bia");

  expect([namesOf("ana"), namesOf("caio")]).toEqual([["Bia Rosa"], ["Bia Rosa"]]);

  database.delete(user).where(eq(user.id, "bia")).run();
  friendships.renew("bia");

  expect(readLists()).toEqual({ ana: {}, bia: {}, caio: {} });
});
