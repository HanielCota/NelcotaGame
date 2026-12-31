import * as v from "valibot";

import { MAX_NICKNAME, writtenNickname } from "./page-messages";
import { id } from "./values";

/** Where the server answers about accounts. */
export const ACCOUNTS_PATH = "/api/auth";

/** Only a precondition for an older tab. The cookie always decides who is signed in. */
export const EXPECTED_ACCOUNT = "x-game-account";

const accountId = v.pipe(id, v.regex(/^[a-z0-9_-]+$/i));

export const MIN_USERNAME = 3;

/** A new account plays with this name until it chooses a nickname, so it is never longer than one. */
export const MAX_USERNAME = MAX_NICKNAME;

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

/** The longest address that an email can have. */
export const MAX_EMAIL = 254;

export const username = v.pipe(
  v.string(),
  v.minLength(MIN_USERNAME),
  v.maxLength(MAX_USERNAME),
  v.regex(/^[a-z\d._]+$/i),
);

const password = v.pipe(v.string(), v.minLength(MIN_PASSWORD), v.maxLength(MAX_PASSWORD));

/** Null when nobody could have this password. */
export function readPassword(text: unknown): string | null {
  return v.is(password, text) ? text : null;
}

/** Null when nobody could have this username. Capital letters are kept, but do not make it another one. */
export function readUsername(text: unknown): string | null {
  return v.is(username, text) ? text : null;
}

const account = v.object({
  id: accountId,
  name: writtenNickname,
  username,
  email: v.pipe(
    v.string(),
    v.maxLength(MAX_EMAIL),
    v.check((value) => value.trim() !== ""),
  ),
});

export type Account = v.InferOutput<typeof account>;

export function readAccount(value: unknown): Account | null {
  const result = v.safeParse(account, value);

  return result.success ? result.output : null;
}

const credentials = v.object({ username });

export function readOwnerName(value: unknown): string | null {
  const result = v.safeParse(credentials, value);

  return result.success ? result.output.username : null;
}
