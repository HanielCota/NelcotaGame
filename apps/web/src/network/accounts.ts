import { readUsername } from "@nelcota/protocol";
import { createAuthClient } from "better-auth/client";
import { usernameClient } from "better-auth/client/plugins";

const TIMEOUT_MS = 10_000;
const TOO_MANY = 429;

export type AccountProblem =
  | "wrongPassword"
  | "usernameTaken"
  | "emailTaken"
  | "badUsername"
  | "badEmail"
  | "badPassword"
  | "tooMany"
  | "unreachable";

/** What each code of Better Auth means to who fills the form. */
const PROBLEMS: Readonly<Record<string, AccountProblem>> = {
  INVALID_USERNAME_OR_PASSWORD: "wrongPassword",
  USERNAME_IS_ALREADY_TAKEN: "usernameTaken",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "emailTaken",
  USERNAME_TOO_SHORT: "badUsername",
  USERNAME_TOO_LONG: "badUsername",
  INVALID_USERNAME: "badUsername",
  INVALID_EMAIL: "badEmail",
  VALIDATION_ERROR: "badEmail", // the email is the only field whose format is checked this early
  PASSWORD_TOO_SHORT: "badPassword",
  PASSWORD_TOO_LONG: "badPassword",
};

/** The name of who is signed in now, or why nobody is. */
export type SignIn = { name: string } | { problem: AccountProblem };

export interface AccountForm {
  username: string;
  password: string;
}

export interface NewAccountForm extends AccountForm {
  email: string;
}

export interface Accounts {
  /** Null when nobody is signed in, or when the server does not answer. */
  readName: () => Promise<string | null>;
  signIn: (form: AccountForm) => Promise<SignIn>;
  signUp: (form: NewAccountForm) => Promise<SignIn>;
  /** False when the server did not hear it, so the person is still signed in. */
  signOut: () => Promise<boolean>;
}

interface Answer {
  data: { user: { name: string } } | null;
  error: { code?: string | undefined; status: number } | null;
}

function readAnswer({ data: signedIn, error }: Answer): SignIn {
  const name = readUsername(signedIn?.user.name);

  if (name !== null) {
    return { name };
  }

  if (error?.status === TOO_MANY) {
    return { problem: "tooMany" };
  }

  return { problem: PROBLEMS[error?.code ?? ""] ?? "unreachable" };
}

/** The accounts of the server. The browser keeps the session in a cookie that this page never sees. */
export function connectToAccounts(address: string): Accounts {
  const client = createAuthClient({
    baseURL: address,
    plugins: [usernameClient({ displayUsername: false })],
    fetchOptions: { timeout: TIMEOUT_MS },
  });

  /** Without a network the request throws, instead of answering. */
  async function ask(send: () => Promise<Answer>): Promise<SignIn> {
    try {
      return readAnswer(await send());
    } catch (error) {
      console.warn("The server of the accounts did not answer.", error);

      return { problem: "unreachable" };
    }
  }

  return {
    async readName() {
      const session = await ask(() => client.getSession());

      return "name" in session ? session.name : null;
    },
    signIn: (form) => ask(() => client.signIn.username(form)),
    // The server keeps the capital letters of the username in the name.
    signUp: (form) => ask(() => client.signUp.email({ ...form, name: form.username })),
    async signOut() {
      try {
        const { error } = await client.signOut();

        return error === null;
      } catch (error) {
        console.warn("The server of the accounts did not answer.", error);

        return false;
      }
    },
  };
}
