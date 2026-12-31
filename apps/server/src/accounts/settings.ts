import { resolve } from "node:path";

import { SERVER_PORT } from "@nelcota/protocol";

const MIN_SECRET = 32;

/** The container has its own, inside a volume. */
const USUAL_FILE = ".data/nelcota.sqlite";

/** Only for the machine of who develops the game. A published server never accepts it. */
const DEVELOPMENT = {
  address: `http://localhost:${SERVER_PORT}`,
  secret: "only-for-the-machine-of-who-develops-the-game",
};

export interface AccountSettings {
  /** The address that people open, such as "https://jogo.example.com". */
  address: string;
  /** Signs the cookies, so nobody can write one by hand. */
  secret: string;
  /** Where the database is. */
  file: string;
}

type Variables = Record<string, string | undefined>;

function readRequired(variables: Variables, name: string): string {
  const value = variables[name]?.trim() ?? "";

  if (value === "") {
    throw new Error(`The variable ${name} is missing. See .env.example.`);
  }

  return value;
}

function readAddress(variables: Variables): string {
  const address = URL.parse(readRequired(variables, "BETTER_AUTH_URL"));

  if (address === null || !["https:", "http:"].includes(address.protocol)) {
    throw new Error("The variable BETTER_AUTH_URL is not the address of a site.");
  }

  if (address.href !== `${address.origin}/`) {
    throw new Error("The variable BETTER_AUTH_URL must contain only the public origin.");
  }

  // Over plain HTTP anybody on the way reads the passwords.
  if (address.protocol === "http:" && address.hostname !== "localhost") {
    throw new Error("The variable BETTER_AUTH_URL needs https, except on localhost.");
  }

  return address.origin;
}

function readSecret(variables: Variables): string {
  const secret = readRequired(variables, "BETTER_AUTH_SECRET");

  if (secret.length < MIN_SECRET || secret === DEVELOPMENT.secret) {
    throw new Error(`The variable BETTER_AUTH_SECRET needs ${MIN_SECRET} random characters.`);
  }

  return secret;
}

function readFile(variables: Variables): string {
  const file = variables["DATABASE_FILE"]?.trim() ?? "";

  return resolve(file === "" ? USUAL_FILE : file);
}

/** A published server has to be told its address and its secret. Throws when something is missing or wrong. */
export function readSettings(variables: Variables, isPublished: boolean): AccountSettings {
  if (!isPublished) {
    return { ...DEVELOPMENT, file: resolve(USUAL_FILE) };
  }

  return {
    address: readAddress(variables),
    secret: readSecret(variables),
    file: readFile(variables),
  };
}
