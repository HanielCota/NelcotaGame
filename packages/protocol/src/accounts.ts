import * as v from "valibot";

import { MAX_NICKNAME } from "./page-messages";

/** Where the server answers about accounts. */
export const ACCOUNTS_PATH = "/api/auth";

export const MIN_USERNAME = 3;

/** Who has an account and no nickname plays with this name, so it is never longer than a nickname. */
export const MAX_USERNAME = MAX_NICKNAME;

export const MIN_PASSWORD = 8;
export const MAX_PASSWORD = 128;

/** The longest address that an email can have. */
export const MAX_EMAIL = 254;

const username = v.pipe(
  v.string(),
  v.minLength(MIN_USERNAME),
  v.maxLength(MAX_USERNAME),
  v.regex(/^[a-z\d._]+$/i),
);

/** Null when nobody could have this username. Capital letters are kept, but do not make it another one. */
export function readUsername(text: unknown): string | null {
  return v.is(username, text) ? text : null;
}
