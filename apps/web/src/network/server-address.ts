import { ACCOUNTS_PATH, MATCH_PATH, SERVER_PORT } from "@nelcota/protocol";

type Address = Pick<Location, "protocol" | "host" | "hostname">;

/** Bun writes this value in the page when it is built. */
const IS_PUBLISHED = process.env.NODE_ENV === "production";

/**
 * The published page comes from the game server itself. While the game is developed, the server runs
 * beside the one of the page, in the same machine.
 */
function findHost({ host, hostname }: Address, isPublished: boolean): string {
  return isPublished ? host : `${hostname}:${SERVER_PORT}`;
}

/** Where the matches are. */
export function findServer(address: Address, isPublished = IS_PUBLISHED): string {
  const protocol = address.protocol === "https:" ? "wss" : "ws";

  return `${protocol}://${findHost(address, isPublished)}${MATCH_PATH}`;
}

/** Where the accounts are. */
export function findAccounts(address: Address, isPublished = IS_PUBLISHED): string {
  return `${address.protocol}//${findHost(address, isPublished)}${ACCOUNTS_PATH}`;
}
