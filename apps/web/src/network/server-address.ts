import { MATCH_PATH, SERVER_PORT } from "@nelcota/protocol";

/** The game server runs beside the server of the page, in the same machine. */
export function findServer({
  protocol,
  hostname,
}: Pick<Location, "protocol" | "hostname">): string {
  return `${protocol === "https:" ? "wss" : "ws"}://${hostname}:${SERVER_PORT}${MATCH_PATH}`;
}
