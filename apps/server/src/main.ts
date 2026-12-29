import { parseArgs } from "node:util";

import { SERVER_PORT } from "@nelcota/protocol";

import { log } from "./log";
import { startServer } from "./server";

/** Without `--host` only this computer reaches the game. */
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: { host: { type: "string", default: "localhost" } },
});

const server = startServer({ hostname: values.host, port: SERVER_PORT });

function stop(): void {
  log("server stopping");
  server.stop().then(
    () => process.exit(0),
    (error: unknown) => {
      console.error(error);
      process.exit(1);
    },
  );
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);
log("server started", { address: server.url.href });
