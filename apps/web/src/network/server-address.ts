import {
  ACCOUNTS_PATH,
  CONTACTS_PATH,
  MATCH_PATH,
  PROFILE_PATH,
  SERVER_PORT,
} from "@nelcota/protocol";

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

function findSocket(address: Address, isPublished: boolean): string {
  const protocol = address.protocol === "https:" ? "wss" : "ws";

  return `${protocol}://${findHost(address, isPublished)}`;
}

/** Where the matches are. */
export function findServer(address: Address, isPublished = IS_PUBLISHED): string {
  return `${findSocket(address, isPublished)}${MATCH_PATH}`;
}

/** Where the server tells about the friends. */
export function findContacts(address: Address, isPublished = IS_PUBLISHED): string {
  return `${findSocket(address, isPublished)}${CONTACTS_PATH}`;
}

function findSite(address: Address, isPublished: boolean): string {
  return `${address.protocol}//${findHost(address, isPublished)}`;
}

/** Where the accounts are. */
export function findAccounts(address: Address, isPublished = IS_PUBLISHED): string {
  return `${findSite(address, isPublished)}${ACCOUNTS_PATH}`;
}

/** Where the server keeps the coins and the choices of who is signed in. */
export function findProfile(address: Address, isPublished = IS_PUBLISHED): string {
  return `${findSite(address, isPublished)}${PROFILE_PATH}`;
}
