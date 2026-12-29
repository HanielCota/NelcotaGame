import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";

import * as tables from "./tables";

/** How long a query waits for another program that is writing, such as a backup. */
const BUSY_MILLISECONDS = 5000;

/** The name that SQLite gives to a database without a file, for the tests. */
export const MEMORY = ":memory:";

export type AccountsDatabase = ReturnType<typeof openDatabase>;

/** Opens the file, creating it if needed, and brings its tables to the version of this code. */
export function openDatabase(file: string, migrationsFolder: string) {
  if (file !== MEMORY) {
    mkdirSync(dirname(file), { recursive: true });
  }

  const client = new Database(file, { create: true, strict: true });

  client.run(`PRAGMA busy_timeout = ${BUSY_MILLISECONDS}`);
  client.run("PRAGMA journal_mode = WAL"); // who reads does not wait for who writes
  client.run("PRAGMA foreign_keys = ON"); // SQLite ignores them by default

  const database = drizzle(client, { schema: tables });

  migrate(database, { migrationsFolder });

  return database;
}
