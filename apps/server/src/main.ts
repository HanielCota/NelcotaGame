import { parseArgs } from "node:util";

import { SERVER_PORT } from "@nelcota/protocol";

import { createAccountPlayers } from "./accounts/account-players";
import { createAccountRoutes } from "./accounts/account-routes";
import { createAccounts } from "./accounts/accounts";
import { openDatabase } from "./accounts/database";
import { readSettings } from "./accounts/settings";
import { createFriendships } from "./contacts/friendships";
import { log } from "./log";
import { readPage, reportingDsn } from "./page";
import { createPreferenceBook } from "./profiles/preferences";
import { createProfileRoutes } from "./profiles/profile-routes";
import { createShop } from "./profiles/shop";
import { createUpgrades } from "./profiles/upgrades";
import { createWallets } from "./profiles/wallets";
import { startServer } from "./server";

/** Without `--host` only this computer reaches the game. `--page` is the folder of the built page, to give it too. */
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: { host: { type: "string", default: "localhost" }, page: { type: "string" } },
});

/** While the game is developed, another server gives the page. */
const isPublished = values.page !== undefined;
const settings = readSettings(Bun.env, isPublished);
const access = isPublished ? { origin: settings.address } : { developmentPort: "4180" };
const page =
  values.page === undefined
    ? {}
    : await readPage(values.page, settings.address, reportingDsn(Bun.env));
const database = openDatabase(settings.file, `${import.meta.dir}/migrations`);
const friendships = createFriendships(database);
const accounts = createAccounts(database, {
  ...settings,
  access,
  onChange: friendships.renew,
});
const players = createAccountPlayers(accounts, database);
const wallets = createWallets(database);
const upgrades = createUpgrades(database);
const shop = createShop(database);
const server = startServer({
  hostname: values.host,
  port: SERVER_PORT,
  page,
  access,
  accounts: createAccountRoutes(
    accounts,
    access,
    settings.address.startsWith("https:") && isPublished,
  ),
  profiles: createProfileRoutes(
    { players, preferences: createPreferenceBook(database), wallets, upgrades, shop },
    access,
  ),
  players,
  friendships,
  wallets,
  upgrades,
  shop,
});

let isStopping = false;

async function finish(): Promise<void> {
  try {
    await server.stop();
  } finally {
    database.$client.close();
  }
}

function stop(): void {
  if (isStopping) {
    return;
  }

  isStopping = true;
  log("server stopping");
  finish().then(
    () => process.exit(0),
    (error: unknown) => {
      console.error(error);
      process.exit(1);
    },
  );
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);
log("server started", { address: server.url.href });
