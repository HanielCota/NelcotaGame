import { type Account, EXPECTED_ACCOUNT, readAccount } from "@nelcota/protocol";
import { createAuthClient } from "better-auth/client";
import { usernameClient } from "better-auth/client/plugins";

export type { Account };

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

function accountClient(address: string) {
  return createAuthClient({
    baseURL: address,
    plugins: [usernameClient()],
    fetchOptions: { timeout: TIMEOUT_MS },
  });
}

/** The accounts of the server. The browser keeps the session in a cookie that this page never sees. */
export function connectToAccounts(address: string, readOwner: () => string | null): Accounts {
  const client = accountClient(address);

  async function change(
    send: (headers: Record<string, string>) => Promise<{ error: Failure | null }>,
  ): Promise<Outcome> {
    try {
      const expected = readOwner();
      const { error } = await send(expected === null ? {} : { [EXPECTED_ACCOUNT]: expected });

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
    signIn: (username, password) =>
      change((headers) => client.signIn.username({ username, password }, { headers })),
    // Friends see the original spelling until the player chooses a nickname.
    signUp: (form) =>
      change((headers) => client.signUp.email({ ...form, name: form.username }, { headers })),
    signOut: () => change((headers) => client.signOut({ fetchOptions: { headers } })),
    signOutOthers: () =>
      change((headers) => client.revokeOtherSessions({ fetchOptions: { headers } })),
    changeName: (name) => change((headers) => client.updateUser({ name }, { headers })),
    // The server hook also requires a password for these changes.
    changeUsername: (username, password) =>
      change((headers) => client.updateUser({ username }, { headers, body: { password } })),
    changeEmail: (newEmail, password) =>
      change((headers) => client.changeEmail({ newEmail }, { headers, body: { password } })),
    changePassword: (newPassword, currentPassword) =>
      change((headers) =>
        client.changePassword(
          { newPassword, currentPassword, revokeOtherSessions: true },
          { headers },
        ),
      ),
    deleteAccount: (password) => change((headers) => client.deleteUser({ password }, { headers })),
  };
}
