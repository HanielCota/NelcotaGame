import {
  EXPECTED_ACCOUNT,
  MAX_EMAIL,
  readAccountId,
  readNickname,
  readUsername,
} from "@nelcota/protocol";
import { createAuthClient } from "better-auth/client";

const TIMEOUT_MS = 10_000;
const SIGNED_OUT = 401;
const TOO_MANY = 429;

export type AccountProblem =
  | "wrongSignIn"
  | "wrongPassword"
  | "usernameTaken"
  | "emailTaken"
  | "badName"
  | "badUsername"
  | "badEmail"
  | "badPassword"
  | "signedOut"
  | "tooMany"
  | "unreachable";

/** What each code of Better Auth means to who fills the form. */
const PROBLEMS: Readonly<Record<string, AccountProblem>> = {
  INVALID_USERNAME_OR_PASSWORD: "wrongSignIn",
  INVALID_PASSWORD: "wrongPassword",
  USERNAME_IS_ALREADY_TAKEN: "usernameTaken",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "emailTaken",
  INVALID_NAME: "badName",
  USERNAME_TOO_SHORT: "badUsername",
  USERNAME_TOO_LONG: "badUsername",
  INVALID_USERNAME: "badUsername",
  INVALID_EMAIL: "badEmail",
  VALIDATION_ERROR: "badEmail", // the email is the only field whose format is checked this early
  PASSWORD_TOO_SHORT: "badPassword",
  PASSWORD_TOO_LONG: "badPassword",
};

export interface Account {
  readonly id: string;
  /** What the friends see. */
  readonly name: string;
  /** What the person types to sign in. */
  readonly username: string;
  readonly email: string;
}

/** Who is signed in, which is null when nobody is, or why the page does not know it. */
export type Session = { account: Account | null } | { problem: AccountProblem };

/** Null when it worked. */
type Outcome = AccountProblem | null;

export interface Accounts {
  read: () => Promise<Session>;
  signIn: (username: string, password: string) => Promise<Outcome>;
  signUp: (form: { username: string; email: string; password: string }) => Promise<Outcome>;
  signOut: () => Promise<Outcome>;
  /** Leaves only this browser signed in. */
  signOutOthers: () => Promise<Outcome>;
  changeName: (name: string) => Promise<Outcome>;
  changeUsername: (username: string, currentPassword: string) => Promise<Outcome>;
  changeEmail: (email: string, currentPassword: string) => Promise<Outcome>;
  /** Also signs out the other browsers, because somebody else may know the old one. */
  changePassword: (password: string, currentPassword: string) => Promise<Outcome>;
  deleteAccount: (currentPassword: string) => Promise<Outcome>;
}

interface Failure {
  code?: string | undefined;
  status: number;
}

function readProblem({ code, status }: Failure): AccountProblem {
  if (status === TOO_MANY) {
    return "tooMany";
  }

  const known = code !== undefined && Object.hasOwn(PROBLEMS, code) ? PROBLEMS[code] : undefined;

  if (known !== undefined) {
    return known;
  }

  return status === SIGNED_OUT ? "signedOut" : "unreachable";
}

function readEmail(user: object): string | null {
  const email = "email" in user && typeof user.email === "string" ? user.email : null;

  return email === null || email.trim() === "" || email.length > MAX_EMAIL ? null : email;
}

/** Null when the server says something that is not an account. */
function readAccount(user: object): Account | null {
  const id = "id" in user ? readAccountId(user.id) : null;
  const name = "name" in user ? readNickname(user.name) : null;
  const username = "username" in user ? readUsername(user.username) : null;
  const email = readEmail(user);

  return id === null || name === null || username === null || email === null
    ? null
    : { id, name, username, email };
}

/** The accounts of the server. The browser keeps the session in a cookie that this page never sees. */
export function connectToAccounts(address: string, readOwner: () => string | null): Accounts {
  const client = createAuthClient({ baseURL: address, fetchOptions: { timeout: TIMEOUT_MS } });

  async function post(path: string, body: object = {}): Promise<Outcome> {
    try {
      const expected = readOwner();
      const headers = expected === null ? {} : { [EXPECTED_ACCOUNT]: expected };
      const { error } = await client.$fetch(path, { method: "POST", body, headers });

      return error === null ? null : readProblem(error);
    } catch (error) {
      console.warn("The server of the accounts did not answer.", error); // as without a network

      return "unreachable";
    }
  }

  return {
    async read() {
      try {
        const { data: session, error } = await client.getSession();

        if (error !== null) {
          return { problem: readProblem(error) };
        }

        if (session === null) {
          return { account: null };
        }

        const account = readAccount(session.user);

        return account === null ? { problem: "unreachable" } : { account };
      } catch (error) {
        console.warn("The server of the accounts did not answer.", error);

        return { problem: "unreachable" };
      }
    },
    signIn: (username, password) => post("/sign-in/username", { username, password }),
    // The friends see the username, with its capital letters, until the person chooses another name.
    signUp: (form) => post("/sign-up/email", { ...form, name: form.username }),
    signOut: () => post("/sign-out"),
    signOutOthers: () => post("/revoke-other-sessions"),
    changeName: (name) => post("/update-user", { name }),
    changeUsername: (username, password) => post("/update-user", { username, password }),
    changeEmail: (newEmail, password) => post("/change-email", { newEmail, password }),
    changePassword: (newPassword, currentPassword) =>
      post("/change-password", { newPassword, currentPassword, revokeOtherSessions: true }),
    deleteAccount: (password) => post("/delete-user", { password }),
  };
}
