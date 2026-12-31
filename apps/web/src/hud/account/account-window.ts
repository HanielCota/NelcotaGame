import { findInput, findPart, setText } from "../page";
import { connectForm, type FieldLimits, findForm, type Send } from "./account-form";

const TITLES = {
  "sign-in": "Entrar",
  "sign-up": "Criar conta",
  "signed-in": "Sua conta",
  "change-name": "Mudar nome",
  "change-username": "Mudar usuário",
  "change-email": "Mudar email",
  "change-password": "Mudar senha",
  devices: "Outros aparelhos",
  "delete-account": "Apagar conta",
} as const;

export type AccountPage = keyof typeof TITLES;

const PAGES = Object.keys(TITLES).filter(isPage);

/** What is said over the account after each change of it. */
const DONE: Partial<Record<AccountPage, string>> = {
  "change-name": "Nome mudado.",
  "change-username": "Usuário mudado. Use o novo para entrar.",
  "change-email": "Email mudado.",
  "change-password": "Senha mudada. Os outros aparelhos saíram da conta.",
  devices: "Os outros aparelhos saíram da conta.",
};

/** Who is signed in. */
interface ShownAccount {
  readonly name: string;
  readonly username: string;
  readonly email: string;
}

export interface AccountWindow {
  open: (page: AccountPage) => void;
  /** Null when nobody is signed in. */
  show: (account: ShownAccount | null) => void;
}

function isPage(name: string | undefined): name is AccountPage {
  return name !== undefined && name in TITLES;
}

function findDialog(): HTMLDialogElement {
  const dialog = findPart("account");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The window of the account is not a dialog.");
  }

  return dialog;
}

/** Where the person goes on: what they came back from, or the first field. */
function findNext(page: AccountPage, from: AccountPage | null): HTMLElement {
  const wanted = page === "signed-in" ? `[data-page="${from ?? ""}"]` : "input";

  return findForm(page).querySelector<HTMLElement>(wanted) ?? findPart("account-close");
}

function showPage(page: AccountPage, from: AccountPage | null = null): void {
  setText(findPart("account-title"), TITLES[page]);

  for (const name of PAGES) {
    findForm(name).hidden = name !== page;
  }

  const next = findNext(page, from);

  next.focus();

  if (next instanceof HTMLInputElement) {
    next.select(); // the name of now is already there, and the first letter replaces it
  }
}

/** The buttons that go from one page of the window to another. */
function connectLinks(onLeave: () => void): void {
  for (const from of PAGES) {
    for (const link of findForm(from).querySelectorAll<HTMLElement>("[data-page]")) {
      const { page } = link.dataset;

      link.addEventListener("click", () => {
        if (isPage(page)) {
          onLeave();
          showPage(page, from);
        }
      });
    }
  }
}

function showAccount(account: ShownAccount | null): void {
  for (const part of ["name", "username", "email"] as const) {
    setText(findPart(`account-${part}`), account?.[part] ?? "");
  }

  setText(findPart("account-button-name"), account?.name ?? "");
  findInput("change-name-name").defaultValue = account?.name ?? "";
}

/** The browser tells it a moment later, when the person may already be typing in the window again. */
function listenToClose(dialog: HTMLDialogElement, onClose: () => void): void {
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      onClose();
    }
  });
}

/** Every form changes the same session, even after the window was closed and reopened. */
function oneAtATime(sends: Readonly<Record<AccountPage, Send>>): (page: AccountPage) => Send {
  let pending = false;

  return (page) => async (values) => {
    if (pending) {
      return { field: null, text: "Espere a alteração anterior terminar e tente de novo." };
    }

    pending = true;

    try {
      return await sends[page](values);
    } finally {
      pending = false;
    }
  };
}

/** The window to sign in, to make an account, and to see and change everything in it. */
export function createAccountWindow(
  limits: FieldLimits,
  sends: Readonly<Record<AccountPage, Send>>,
): AccountWindow {
  const dialog = findDialog();
  const button = findPart("account-button");
  const done = findPart("account-done");
  const send = oneAtATime(sends);
  let openedAt: AccountPage = "signed-in";
  let isSignedIn = false;

  function open(page: AccountPage): void {
    openedAt = page;
    resetAll();
    dialog.showModal();
    showPage(page);
  }

  /** Who came from the account sees it with the change. Who came for one thing is done with it. */
  function finish(page: AccountPage): void {
    if (!dialog.open || openedAt === page) {
      dialog.close();

      return;
    }

    resetAll();
    setText(done, DONE[page] ?? "");
    showPage("signed-in", page);
  }

  const resets = PAGES.map((page) =>
    connectForm(page, limits, {
      send: send(page),
      onDone() {
        finish(page);
      },
    }),
  );

  // No password stays in a page that nobody sees.
  function resetAll(): void {
    setText(done, "");

    for (const reset of resets) {
      reset();
    }
  }

  button.addEventListener("click", () => {
    open("signed-in");
  });
  listenToClose(dialog, resetAll);
  findPart("account-close").addEventListener("click", () => {
    dialog.close();
  });

  connectLinks(resetAll);

  return {
    open,
    show(account) {
      // It closes before the button that opened it goes, or nobody would have the focus.
      if (isSignedIn !== (account !== null)) {
        dialog.close();
      }

      isSignedIn = account !== null;
      button.hidden = !isSignedIn;

      showAccount(account);
    },
  };
}
