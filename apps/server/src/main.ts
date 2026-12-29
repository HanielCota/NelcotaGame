import { parseArgs } from "node:util";

import { SERVER_PORT } from "@nelcota/protocol";

import { log } from "./log";
import { readPage } from "./page";
import { startServer } from "./server";

/** Without `--host` only this computer reaches the game. `--page` is the folder of the built page, to give it too. */
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: { host: { type: "string", default: "localhost" }, page: { type: "string" } },
});

const page = values.page === undefined ? {} : await readPage(values.page);
const server = startServer({ hostname: values.host, port: SERVER_PORT, page });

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
