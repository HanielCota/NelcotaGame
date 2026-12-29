import {
  MAX_EMAIL,
  MAX_PASSWORD,
  MAX_USERNAME,
  MIN_PASSWORD,
  MIN_USERNAME,
} from "@nelcota/protocol";

import { type AccountTrouble, createAccountWindow } from "../../hud/account/account-window";
import { type AccountProblem, connectToAccounts, type SignIn } from "../../network/accounts";
import { findAccounts } from "../../network/server-address";

const LIMITS = {
  leastUsername: MIN_USERNAME,
  mostUsername: MAX_USERNAME,
  leastPassword: MIN_PASSWORD,
  mostPassword: MAX_PASSWORD,
  mostEmail: MAX_EMAIL,
};

const TROUBLES: Readonly<Record<AccountProblem, AccountTrouble>> = {
  wrongPassword: { text: "Usuário ou senha errados.", field: "password" },
  usernameTaken: { text: "Este usuário já existe. Escolha outro.", field: "username" },
  emailTaken: { text: "Este email já tem uma conta. Entre com ela.", field: "email" },
  badUsername: {
    text: `O usuário tem de ${MIN_USERNAME} a ${MAX_USERNAME} letras sem acento, números, pontos ou sublinhados.`,
    field: "username",
  },
  badEmail: { text: "Este email não está completo.", field: "email" },
  badPassword: {
    text: `A senha tem de ${MIN_PASSWORD} a ${MAX_PASSWORD} letras, números ou símbolos.`,
    field: "password",
  },
  tooMany: { text: "Foram muitas tentativas. Espere alguns minutos.", field: null },
  unreachable: { text: "O servidor não respondeu. Tente de novo daqui a pouco.", field: null },
};

/** Lets people sign in, and tells the name of who is signed in each time it changes. */
export function openAccount(onChange: (name: string | null) => void): void {
  const accounts = connectToAccounts(findAccounts(location));

  function change(name: string | null): void {
    showName(name);
    onChange(name);
  }

  function settle(answer: SignIn): AccountTrouble | null {
    if ("problem" in answer) {
      return TROUBLES[answer.problem];
    }

    change(answer.name);

    return null;
  }

  const showName = createAccountWindow(LIMITS, {
    signIn: async (form) => settle(await accounts.signIn(form)),
    signUp: async (form) => settle(await accounts.signUp(form)),
    async signOut() {
      if (!(await accounts.signOut())) {
        return TROUBLES.unreachable;
      }

      change(null);

      return null;
    },
  });

  accounts
    .readName()
    .then((name) => {
      if (name !== null) {
        change(name);
      }
    })
    .catch(console.error);
}
