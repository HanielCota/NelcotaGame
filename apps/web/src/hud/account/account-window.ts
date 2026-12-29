import { findInput, findPart, setText } from "../page";

type Field = "username" | "email" | "password";

/** What went wrong, and the field that fixes it. Null when it is none of them. */
export interface AccountTrouble {
  text: string;
  field: Field | null;
}

interface SignInForm {
  username: string;
  password: string;
}

interface AccountActions {
  /** Each one gives null when it worked. */
  signIn: (form: SignInForm) => Promise<AccountTrouble | null>;
  signUp: (form: SignInForm & { email: string }) => Promise<AccountTrouble | null>;
  signOut: () => Promise<AccountTrouble | null>;
}

interface AccountLimits {
  leastUsername: number;
  mostUsername: number;
  leastPassword: number;
  mostPassword: number;
  mostEmail: number;
}

type PageName = "sign-in" | "sign-up" | "signed-in";

const TITLES: Readonly<Record<PageName, string>> = {
  "sign-in": "Entrar",
  "sign-up": "Criar conta",
  "signed-in": "Sua conta",
};

const LOST: AccountTrouble = {
  text: "Algo deu errado. Recarregue a página para tentar de novo.",
  field: null,
};

function findDialog(): HTMLDialogElement {
  const dialog = findPart("account");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The window of the account is not a dialog.");
  }

  return dialog;
}

function findForm(id: string): HTMLFormElement {
  const form = findPart(id);

  if (!(form instanceof HTMLFormElement)) {
    throw new Error(`The part "${id}" of the page is not a form.`);
  }

  return form;
}

function limitUsername(input: HTMLInputElement, limits: AccountLimits): void {
  input.minLength = limits.leastUsername;
  input.maxLength = limits.mostUsername;
}

/** What is common to the forms: one request at a time, and the trouble beside who can fix it. */
function connectForm(
  page: PageName,
  fields: Partial<Record<Field, HTMLInputElement>>,
  send: () => Promise<AccountTrouble | null>,
): () => void {
  const form = findForm(`${page}-form`);
  const problem = findPart(`${page}-problem`);
  const submit = findPart(`${page}-submit`);
  let isSending = false;

  function clear(): void {
    setText(problem, "");

    for (const input of Object.values(fields)) {
      input.ariaInvalid = null;
    }
  }

  function tell({ text, field }: AccountTrouble): void {
    const input = field === null ? undefined : fields[field];

    setText(problem, text);

    if (input !== undefined) {
      input.ariaInvalid = "true";
      input.focus();
    }
  }

  async function submitOnce(): Promise<void> {
    isSending = true;
    submit.ariaDisabled = "true"; // it is never disabled, because it would lose the focus
    clear();

    try {
      const trouble = await send();

      if (trouble !== null) {
        tell(trouble);
      }
    } catch (error) {
      console.error(error);
      tell(LOST);
    } finally {
      isSending = false;
      submit.ariaDisabled = "false";
    }
  }

  form.addEventListener("input", clear);
  form.addEventListener("submit", (event) => {
    event.preventDefault();

    if (!isSending) {
      submitOnce().catch(console.error);
    }
  });

  return () => {
    form.reset();
    clear();
  };
}

/** The eye shows and hides the password. Gives the way to hide it again. */
function connectReveal(page: PageName, password: HTMLInputElement): () => void {
  const reveal = findPart(`${page}-reveal`);

  function show(isShown: boolean): void {
    reveal.ariaPressed = String(isShown);
    password.type = isShown ? "text" : "password";
  }

  reveal.addEventListener("click", () => {
    show(password.type === "password");
  });

  return () => {
    show(false);
  };
}

function connectSignIn(limits: AccountLimits, signIn: AccountActions["signIn"]): () => void {
  const username = findInput("sign-in-username");
  const password = findInput("sign-in-password");
  const hide = connectReveal("sign-in", password);

  limitUsername(username, limits);
  password.maxLength = limits.mostPassword;

  const reset = connectForm("sign-in", { username, password }, () =>
    signIn({ username: username.value, password: password.value }),
  );

  return () => {
    reset();
    hide();
  };
}

function connectSignUp(limits: AccountLimits, signUp: AccountActions["signUp"]): () => void {
  const username = findInput("sign-up-username");
  const email = findInput("sign-up-email");
  const password = findInput("sign-up-password");
  const hide = connectReveal("sign-up", password);

  limitUsername(username, limits);
  email.maxLength = limits.mostEmail;
  password.minLength = limits.leastPassword;
  password.maxLength = limits.mostPassword;

  const reset = connectForm("sign-up", { username, email, password }, () =>
    signUp({ username: username.value, email: email.value, password: password.value }),
  );

  return () => {
    reset();
    hide();
  };
}

/**
 * The button of the account and its window, to sign in, make an account or sign out. Gives the way to
 * tell who is signed in, which is null when nobody is.
 */
export function createAccountWindow(
  limits: AccountLimits,
  { signIn, signUp, signOut }: AccountActions,
): (name: string | null) => void {
  const dialog = findDialog();
  const button = findPart("account-button");
  const title = findPart("account-title");
  const resets = [
    connectSignIn(limits, signIn),
    connectSignUp(limits, signUp),
    connectForm("signed-in", {}, signOut),
  ];
  let signedIn: string | null = null;

  function showPage(shown: PageName): void {
    setText(title, TITLES[shown]);

    for (const page of ["sign-in", "sign-up", "signed-in"] as const) {
      findForm(`${page}-form`).hidden = page !== shown;
    }
  }

  button.addEventListener("click", () => {
    showPage(signedIn === null ? "sign-in" : "signed-in");
    dialog.showModal();
  });
  dialog.addEventListener("close", () => {
    // No password stays in a window that nobody sees.
    for (const reset of resets) {
      reset();
    }
  });
  findPart("account-close").addEventListener("click", () => {
    dialog.close();
  });
  findPart("to-sign-up").addEventListener("click", () => {
    showPage("sign-up");
    findInput("sign-up-username").focus();
  });
  findPart("to-sign-in").addEventListener("click", () => {
    showPage("sign-in");
    findInput("sign-in-username").focus();
  });

  return (name) => {
    signedIn = name;
    setText(findPart("account-name"), name ?? "Entrar");
    setText(findPart("signed-in-name"), name ?? "");
    button.title = name === null ? "" : "Sua conta";
    dialog.close();
  };
}
