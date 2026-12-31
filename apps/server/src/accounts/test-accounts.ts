import { ACCOUNTS_PATH } from "@nelcota/protocol";

import { createFriendships } from "../contacts/friendships";
import { createPreferenceBook } from "../profiles/preferences";
import { createProfileRoutes } from "../profiles/profile-routes";
import { createShop } from "../profiles/shop";
import { createUpgrades } from "../profiles/upgrades";
import { createWallets } from "../profiles/wallets";
import { type GameServer, startServer } from "../server";
import { createAccountPlayers } from "./account-players";
import { createAccountRoutes } from "./account-routes";
import { createAccounts } from "./accounts";
import { type AccountsDatabase, MEMORY, openDatabase } from "./database";

const WAIT_MS = 5000;

export const MIGRATIONS = `${import.meta.dir}/../migrations`;

export const PASSWORD = "caju-maduro-42";

/** The form of a new account, as the page sends it. */
export function newAccount(name: string): Record<string, string> {
  return { name, username: name, email: `${name}@example.com`.toLowerCase(), password: PASSWORD };
}

export interface TestServer extends GameServer {
  database: AccountsDatabase;
}

interface TestServerOptions {
  isPageElsewhere?: boolean;
  address?: string;
  /** Of the matches, which may run faster than in the real life. */
  readClock?: () => number;
}

/** A game server with accounts, in a database that ends with it. */
export function startTestServer({
  isPageElsewhere = true,
  address = "https://game.example.com",
  readClock,
}: TestServerOptions = {}): TestServer {
  const database = openDatabase(MEMORY, MIGRATIONS);
  const access = isPageElsewhere ? { developmentPort: null } : { origin: address };
  const friendships = createFriendships(database);
  const accounts = createAccounts(database, {
    address,
    secret: "only-for-the-tests-of-the-accounts",
    access,
    onChange: friendships.renew,
  });
  const players = createAccountPlayers(accounts, database);
  const wallets = createWallets(database);
  const upgrades = createUpgrades(database);
  const shop = createShop(database);
  const server = startServer({
    hostname: "127.0.0.1",
    port: 0,
    access,
    accounts: createAccountRoutes(accounts, access, true),
    profiles: createProfileRoutes(
      { players, preferences: createPreferenceBook(database), wallets, upgrades, shop },
      access,
    ),
    players,
    friendships,
    wallets,
    upgrades,
    shop,
    ...(readClock === undefined ? {} : { readClock }),
  });

  return {
    ...server,
    database,
    async stop() {
      await server.stop();
      database.$client.close();
    },
  };
}

let visitors = 0;

/** Better Auth counts the attempts of each address for the whole process, so nobody shares one here. */
function nextAddress(): string {
  visitors += 1;

  return `198.51.${Math.floor(visitors / 256)}.${visitors % 256}`;
}

/** A browser that keeps the cookie of the session, without a screen. */
export class TestVisitor {
  cookie = "";
  private readonly server: GameServer;
  private readonly headers: Record<string, string>;

  constructor(server: GameServer, headers: Record<string, string> = {}) {
    this.server = server;
    this.headers = {
      origin: server.url.origin,
      "x-forwarded-for": nextAddress(),
      ...headers,
    };
  }

  async ask(path: string, form?: object): Promise<Response> {
    const response = await fetch(new URL(`${ACCOUNTS_PATH}${path}`, this.server.url), {
      method: form === undefined ? "GET" : "POST",
      headers: { ...this.headers, cookie: this.cookie, "content-type": "application/json" },
      ...(form === undefined ? {} : { body: JSON.stringify(form) }),
      signal: AbortSignal.timeout(WAIT_MS),
    });
    const [cookie] = response.headers.getSetCookie();

    this.cookie = cookie?.split(";", 1)[0] ?? this.cookie;

    return response;
  }
}

export async function signUp(server: GameServer, name = "Ana"): Promise<TestVisitor> {
  const visitor = new TestVisitor(server);
  const { status } = await visitor.ask("/sign-up/email", newAccount(name));

  if (status !== 200) {
    throw new Error(`The new account was refused with ${status}.`);
  }

  return visitor;
}

/** Null when nobody is signed in. */
export async function readSession(visitor: TestVisitor): Promise<unknown> {
  return await (await visitor.ask("/get-session")).json();
}
