import { MATCH_PATH, SERVER_PORT } from "@nelcota/protocol";

type Address = Pick<Location, "protocol" | "host" | "hostname">;

/** Bun writes this value in the page when it is built. */
const IS_PUBLISHED = process.env.NODE_ENV === "production";

/**
 * The published page comes from the game server itself. While the game is developed, the server runs
 * beside the one of the page, in the same machine.
 */
export function findServer(
  { protocol, host, hostname }: Address,
  isPublished = IS_PUBLISHED,
): string {
  const server = isPublished ? host : `${hostname}:${SERVER_PORT}`;

  return `${protocol === "https:" ? "wss" : "ws"}://${server}${MATCH_PATH}`;
}
