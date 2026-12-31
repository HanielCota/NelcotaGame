import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import {
  MAX_EMAIL,
  MAX_PASSWORD,
  MAX_USERNAME,
  MIN_PASSWORD,
  MIN_USERNAME,
  readUsername,
} from "@nelcota/protocol";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError } from "better-auth/api";
import { username } from "better-auth/plugins";
import { eq } from "drizzle-orm";

import { findKnownPage, type PageAccess } from "../known-page";
import { log } from "../log";
import { askForPassword, checkUserChange } from "./account-changes";
import type { AccountsDatabase } from "./database";
import type { AccountSettings } from "./settings";
import * as tables from "./tables";

/** The routes write here who asked, so nobody chooses their own address to escape the limits. */
export const ADDRESS_HEADER = "x-visitor-address";

/** The least that OWASP recommends. The game runs in the same machine, and needs the memory and the time. */
const ARGON = { algorithm: "argon2id", memoryCost: 19_456, timeCost: 2 } as const;

/** Who found a page open does not take the account away, or guess the password in it. */
const GUARDED = { window: 300, max: 10 };

/** Attempts of one address, in seconds. A house with some friends shares the same one. */
const LIMITS = {
  "/sign-in/username": { window: 300, max: 20 },
  "/sign-up/email": { window: 3600, max: 20 },
  "/update-user": GUARDED,
  "/change-email": GUARDED,
  "/change-password": GUARDED,
  "/delete-user": GUARDED,
};

interface NewUser {
  name: string;
  email: string;
}

/** Better Auth lets the name be anything and the username be missing. Here they are the same word. */
function checkNewUser<User extends NewUser>(user: User): { data: User & { image: null } } {
  const written = readUsername(user.name);
  const kept = "username" in user ? readUsername(user.username) : null;

  if (written === null || written.toLowerCase() !== kept?.toLowerCase()) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_USERNAME" });
  }

  if (user.email.length > MAX_EMAIL) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_EMAIL" });
  }

  return { data: { ...user, image: null } };
}

/** The message of a failed query has its values, such as the email. Its cause tells enough without them. */
function describeFailure(details: readonly unknown[]): string {
  const failure = details.find((detail) => detail instanceof Error);

  if (failure === undefined) {
    return "";
  }

  return failure.cause instanceof Error ? failure.cause.message : failure.name;
}

interface AccountOptions extends Pick<AccountSettings, "address" | "secret"> {
  /** While the game is developed, the page comes from another port of the same machine. */
  access: PageAccess;
  /** This account has other values now, or was deleted. */
  onChange: (id: string) => void;
}

type TellChange = AccountOptions["onChange"];

/** Better Auth waits for an answer of each one that it calls. */
function tellChange(onChange: TellChange): (user: { id: string }) => Promise<void> {
  return ({ id }) => {
    onChange(id);

    return Promise.resolve();
  };
}

/** What happens around each change of the accounts in the database. */
function createHooks(onChange: TellChange, invalidate: () => Promise<void>) {
  return {
    user: {
      delete: { after: invalidate },
      create: { before: (user) => Promise.resolve(checkNewUser(user)) },
      update: {
        before: (change) => Promise.resolve(checkUserChange(change)),
        after: tellChange(onChange),
      },
    },
    session: {
      delete: { after: invalidate },
      create: {
        // Nothing uses the address and the browser of the person, so they are not kept.
        before: (session) =>
          Promise.resolve({ data: { ...session, ipAddress: null, userAgent: null } }),
      },
    },
  } satisfies BetterAuthOptions["databaseHooks"];
}

const USERNAME_OPTIONS = {
  minUsernameLength: MIN_USERNAME,
  maxUsernameLength: MAX_USERNAME,
  displayUsername: false,
} as const;

function configureAuth(
  database: AccountsDatabase,
  { address, secret, access, onChange }: AccountOptions,
  invalidate: () => Promise<void>,
) {
  return betterAuth({
    baseURL: address,
    secret,
    trustedOrigins(request) {
      const page = request === undefined ? null : findKnownPage(request, access);

      return page === null ? [] : [page];
    },
    database: drizzleAdapter(database, { provider: "sqlite", schema: tables }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: MIN_PASSWORD,
      maxPasswordLength: MAX_PASSWORD,
      password: {
        hash: (password) => Bun.password.hash(password, ARGON),
        verify: ({ hash, password }) => Bun.password.verify(password, hash),
      },
    },
    user: {
      changeEmail: { enabled: true, updateEmailWithoutVerification: true },
      deleteUser: { enabled: true, afterDelete: tellChange(onChange) },
    },
    hooks: { before: askForPassword },
    plugins: [username(USERNAME_OPTIONS)],
    logger: {
      level: "warn", // below it there are emails
      log(level, _message, ...details) {
        log("account trouble", { level, failure: describeFailure(details) });
      },
    },
    rateLimit: { enabled: true, customRules: LIMITS },
    advanced: {
      ipAddress: { ipAddressHeaders: [ADDRESS_HEADER] },
      disableOriginCheck: false, // in a test it would be off by itself
    },
    databaseHooks: createHooks(onChange, invalidate),
  });
}

/** Who has an account, and who is signed in. */
export function createAccounts(database: AccountsDatabase, options: AccountOptions) {
  let revision = 0;
  const auth = configureAuth(database, options, () => {
    revision += 1;

    return Promise.resolve();
  });

  return {
    api: auth.api,
    handler: auth.handler,
    readRevision: () => revision,
    findId(name: string) {
      const { user } = tables;

      return (
        database
          .select({ id: user.id })
          .from(user)
          .where(eq(user.username, name.toLowerCase()))
          .get()?.id ?? null
      );
    },
  };
}

export type Accounts = ReturnType<typeof createAccounts>;
