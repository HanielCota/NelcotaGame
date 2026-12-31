import { startServer } from "../../apps/server/src/server";
import {
  NO_FRIENDSHIPS,
  NO_SHOP,
  NO_UPGRADES,
  NO_WALLETS,
  TEST_PLAYERS,
} from "../../apps/server/src/test-players";
import { STATE_FORMAT } from "../../packages/protocol/src/protocol";

const k6 = Bun.which(Bun.env["K6_BIN"] ?? "k6");

if (k6 === null) {
  throw new Error("Install Grafana k6 or set K6_BIN to its executable.");
}

const rooms = Number(Bun.env["LOAD_ROOMS"] ?? 50);
if (!Number.isInteger(rooms) || rooms < 1 || rooms > 100) {
  throw new Error("LOAD_ROOMS must be between 1 and 100.");
}

/** No user-supplied host, real accounts or persistent storage. */
const server = startServer({
  hostname: "127.0.0.1",
  port: 0,
  players: TEST_PLAYERS,
  friendships: NO_FRIENDSHIPS,
  shop: NO_SHOP,
  wallets: NO_WALLETS,
  upgrades: NO_UPGRADES,
});

try {
  const format = Bun.argv.includes("--json") ? "json" : STATE_FORMAT;
  const run = Bun.spawn(
    [
      k6,
      "run",
      "--no-usage-report",
      "--quiet",
      "-e",
      `PORT=${server.url.port}`,
      "-e",
      `FORMAT=${format}`,
      "-e",
      `ROOMS=${rooms}`,
      "tests/load/rooms.ts",
    ],
    {
      stdout: "inherit",
      stderr: "inherit",
      timeout: 60000,
      // Keep the local generator from competing for all cores with the game.
      env: { ...Bun.env, GOMAXPROCS: Bun.env["GOMAXPROCS"] ?? "3" },
    },
  );

  process.exitCode = await run.exited;
} finally {
  await server.stop();
}
