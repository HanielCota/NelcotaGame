import {
  MAX_EMAIL,
  MAX_NICKNAME,
  MAX_PASSWORD,
  MAX_USERNAME,
  MIN_PASSWORD,
  MIN_USERNAME,
  readNickname,
} from "@nelcota/protocol";

import type { AccountTrouble, FieldLimits, Send } from "../../hud/account/account-form";
import {
  type AccountPage,
  type AccountWindow,
  createAccountWindow,
} from "../../hud/account/account-window";
import {
  type Account,
  type AccountProblem,
  type Accounts,
  connectToAccounts,
  type Session,
} from "../../network/accounts";
import { findAccounts } from "../../network/server-address";

const LIMITS: FieldLimits = {
  name: { least: 1, most: MAX_NICKNAME },
  username: { least: MIN_USERNAME, most: MAX_USERNAME },
  email: { least: 1, most: MAX_EMAIL },
  password: { least: MIN_PASSWORD, most: MAX_PASSWORD },
  currentPassword: { least: 1, most: MAX_PASSWORD },
};

const TROUBLES: Readonly<Record<AccountProblem, AccountTrouble>> = {
  wrongSignIn: { text: "Usuário ou senha errados.", field: "currentPassword" },
  wrongPassword: { text: "Senha errada.", field: "currentPassword" },
  usernameTaken: { text: "Este usuário já existe. Escolha outro.", field: "username" },
  emailTaken: { text: "Este email já tem uma conta.", field: "email" },
  badName: { text: "Use letras, números, espaço, ponto, hífen ou sublinhado.", field: "name" },
  badUsername: {
    text: `O usuário tem de ${MIN_USERNAME} a ${MAX_USERNAME} letras sem acento, números, pontos ou sublinhados.`,
    field: "username",
  },
  badEmail: { text: "Este email não está completo.", field: "email" },
  badPassword: {
    text: `A senha tem de ${MIN_PASSWORD} a ${MAX_PASSWORD} letras, números ou símbolos.`,
    field: "password",
  },
  signedOut: { text: "Você saiu da conta. Entre de novo.", field: null },
  tooMany: { text: "Foram muitas tentativas. Espere alguns minutos.", field: null },
  unreachable: { text: "O servidor não respondeu. Tente de novo daqui a pouco.", field: null },
};

const SAME_EMAIL: AccountTrouble = { text: "Este já é o seu email.", field: "email" };

export interface AccountDesk {
  /** Asks the server who is signed in, and shows it. */
  read: () => Promise<Session>;
  open: AccountWindow["open"];
}

interface SendParts {
  accounts: Accounts;
  /** Shows how the account is after a request, or tells what was wrong with it. */
  settle: (problem: AccountProblem | null) => Promise<AccountTrouble | null>;
  readNow: () => Account | null;
}

/** What each page of the window asks of the server. */
function createSends({ accounts, settle, readNow }: SendParts): Record<AccountPage, Send> {
  return {
    "sign-in": async ({ username, currentPassword }) =>
      await settle(await accounts.signIn(username, currentPassword)),
    "sign-up": async ({ username, email, password }) =>
      await settle(await accounts.signUp({ username, email, password })),
    "signed-in": async () => await settle(await accounts.signOut()),
    async "change-name"({ name }) {
      const nickname = readNickname(name);

      return nickname === null
        ? TROUBLES.badName
        : await settle(await accounts.changeName(nickname));
    },
    "change-username": async ({ username, currentPassword }) =>
      await settle(await accounts.changeUsername(username, currentPassword)),
    async "change-email"({ email, currentPassword }) {
      const wanted = email.toLowerCase();

      if (readNow()?.email === wanted) {
        return SAME_EMAIL;
      }

      const trouble = await settle(await accounts.changeEmail(email, currentPassword));
      const now = readNow();

      // The server does not say that somebody else has this email. It only leaves the old one.
      return trouble === null && now !== null && now.email !== wanted
        ? TROUBLES.emailTaken
        : trouble;
    },
    "change-password": async ({ password, currentPassword }) =>
      await settle(await accounts.changePassword(password, currentPassword)),
    devices: async () => await settle(await accounts.signOutOthers()),
    "delete-account": async ({ currentPassword }) =>
      await settle(await accounts.deleteAccount(currentPassword)),
  };
}

/** Lets people sign in and change their account, and tells who is signed in each time it changes. */
export function openAccount(onChange: (account: Account | null) => void): AccountDesk {
  let now: Account | null = null;
  const accounts = connectToAccounts(findAccounts(location), () => now?.id ?? null);
  let revision = 0;

  function show(account: Account | null): void {
    revision += 1;
    now = account;
    page.show(account);
  }

  function change(account: Account | null): null {
    show(account);
    onChange(account);

    return null;
  }

  /** What the account is after a change comes from the server, and never from what was typed. */
  async function settle(problem: AccountProblem | null): Promise<AccountTrouble | null> {
    if (problem === "signedOut") {
      return change(null);
    }

    if (problem !== null) {
      return TROUBLES[problem];
    }

    const session = await accounts.read();

    return "problem" in session ? TROUBLES[session.problem] : change(session.account);
  }

  const page = createAccountWindow(LIMITS, createSends({ accounts, settle, readNow: () => now }));

  return {
    async read() {
      const reading = ++revision;
      const session = await accounts.read();

      if (reading !== revision) {
        return { problem: "unreachable" };
      }

      if ("account" in session) {
        show(session.account);
      }

      return session;
    },
    open: page.open,
  };
}
