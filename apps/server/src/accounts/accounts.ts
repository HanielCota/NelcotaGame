import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import {
  MAX_EMAIL,
  MAX_PASSWORD,
  MAX_USERNAME,
  MIN_PASSWORD,
  MIN_USERNAME,
  readNickname,
  readPassword,
  readUsername,
} from "@nelcota/protocol";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getSessionFromCtx } from "better-auth/api";
import { username } from "better-auth/plugins";

import { findKnownPage } from "../known-page";
import { log } from "../log";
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

/** What changes in an account. Better Auth sends the fields that stay as they are without a value. */
interface UserChange {
  name?: unknown;
  username?: unknown;
  email?: unknown;
  image?: unknown;
}

/** The name is what the friends see. Nobody chooses a picture, because the game shows none. */
function checkUserChange<Change extends UserChange>(change: Change): { data: Change } {
  const { name, username: login, email, image } = change;

  if (image !== undefined) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_IMAGE" });
  }

  if (login !== undefined && readUsername(login) === null) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_USERNAME" });
  }

  if (email !== undefined && String(email).length > MAX_EMAIL) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_EMAIL" });
  }

  if (name === undefined) {
    return { data: change };
  }

  const nickname = readNickname(name);

  if (nickname === null) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_NAME" });
  }

  return { data: { ...change, name: nickname } };
}

const PASSWORD_PATHS = new Set(["/change-email", "/delete-user"]);

/** What somebody could use to take the account from its owner. The new password asks for the old one by itself. */
function needsPassword(path: string, form: object): boolean {
  return PASSWORD_PATHS.has(path) || (path === "/update-user" && "username" in form);
}

/** Better Auth does not ask for the password to change the email or the username. */
const askForPassword = createAuthMiddleware(async (context) => {
  const body: unknown = context.body;
  const form = typeof body === "object" && body !== null ? body : {};

  if (!needsPassword(context.path, form)) {
    return;
  }

  const session = await getSessionFromCtx(context);

  if (session === null) {
    throw new APIError("UNAUTHORIZED");
  }

  const { internalAdapter, password } = context.context;
  const account = await internalAdapter.findCredentialAccount(session.user.id);
  const hash = account?.password ?? "";
  const typed = "password" in form ? readPassword(form.password) : null;

  if (hash === "" || typed === null || !(await password.verify({ hash, password: typed }))) {
    throw new APIError("BAD_REQUEST", { code: "INVALID_PASSWORD" });
  }
});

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
  isPageElsewhere: boolean;
}

/** Who has an account, and who is signed in. */
export function createAccounts(
  database: AccountsDatabase,
  { address, secret, isPageElsewhere }: AccountOptions,
) {
  return betterAuth({
    baseURL: address,
    secret,
    trustedOrigins(request) {
      const page = isPageElsewhere && request !== undefined ? findKnownPage(request) : null;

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
      deleteUser: { enabled: true },
    },
    hooks: { before: askForPassword },
    plugins: [
      username({
        minUsernameLength: MIN_USERNAME,
        maxUsernameLength: MAX_USERNAME,
        displayUsername: false,
      }),
    ],
    logger: {
      level: "warn", // below it there are emails
      log(level, message, ...details) {
        log("account trouble", { level, message, failure: describeFailure(details) });
      },
    },
    rateLimit: { enabled: true, customRules: LIMITS },
    advanced: {
      ipAddress: { ipAddressHeaders: [ADDRESS_HEADER] },
      disableOriginCheck: false, // in a test it would be off by itself
    },
    databaseHooks: {
      user: {
        create: { before: (user) => Promise.resolve(checkNewUser(user)) },
        update: { before: (change) => Promise.resolve(checkUserChange(change)) },
      },
      session: {
        create: {
          // Nothing uses the address and the browser of the person, so they are not kept.
          before: (session) =>
            Promise.resolve({ data: { ...session, ipAddress: null, userAgent: null } }),
        },
      },
    },
  });
}

export type Accounts = ReturnType<typeof createAccounts>;
