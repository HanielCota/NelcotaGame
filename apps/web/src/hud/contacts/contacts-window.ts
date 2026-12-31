import { findInput, findPart, setText } from "../page";
import { createContactList } from "./contact-list";
import { describeAsking, type ShownContact } from "./contact-text";
import type { ContactDeed } from "./main-deed";
import { createNearby } from "./nearby";

/** What the window knows about the friends. */
export type ContactsStatus =
  | { kind: "connecting" }
  /** The connection fell, and what was known is old. */
  | { kind: "lost" }
  | { kind: "ready"; contacts: readonly ShownContact[] };

/** What was wrong, in words for the person. Null when it worked. */
type Outcome = Promise<string | null>;

export interface ContactsActions {
  onAdd: (username: string) => Outcome;
  onAccept: (id: string) => Outcome;
  onRemove: (id: string) => Outcome;
  onInvite: (id: string) => Outcome;
  /** Goes to the room of who called. */
  onEnter: (id: string) => void;
  /** For who is not in the list. */
  onCopy: () => void;
}

export interface ContactsWindow {
  open: () => void;
  close: () => void;
  show: (status: ContactsStatus) => void;
  /** Null when nobody is signed in, and then there is no button either. */
  showOwner: (username: string | null) => void;
}

const LOST = "Algo deu errado. Recarregue a página para tentar de novo.";

const DONE: Readonly<Record<Exclude<ContactDeed, "enter">, (contact: ShownContact) => string>> = {
  accept: ({ name }) => `Agora você e ${name} são amigos.`,
  invite: ({ name }) => `Convite enviado para ${name}.`,
  remove: ({ name, state }) =>
    state === "asked" ? `O pedido para ${name} foi cancelado.` : `${name} saiu da sua lista.`,
};

function findDialog(): HTMLDialogElement {
  const dialog = findPart("contacts");

  if (!(dialog instanceof HTMLDialogElement)) {
    throw new Error("The window of the friends is not a dialog.");
  }

  return dialog;
}

function describeStatus(status: ContactsStatus): string {
  switch (status.kind) {
    case "connecting":
      return "Procurando os seus amigos…";
    case "lost":
      return "Sem conexão com o servidor. Tentando de novo…";
    case "ready":
      return status.contacts.length === 0
        ? "A sua lista está vazia. Peça o usuário de um amigo e adicione aqui em cima."
        : "";
  }
}

/** Does one thing at a time, and tells how it ended. */
function createTeller(): {
  reset: () => void;
  run: (button: HTMLElement, ask: () => Outcome, done: string) => Promise<boolean>;
} {
  const news = findPart("contacts-news");
  let isBusy = false;
  let revision = 0;

  function tell(text: string, isProblem: boolean): void {
    setText(news, text);
    news.dataset["isProblem"] = String(isProblem);
  }

  return {
    reset() {
      revision += 1;
      tell("", false);
    },
    async run(button, ask, done) {
      if (isBusy) {
        return false;
      }

      const asked = revision;

      isBusy = true;
      button.ariaDisabled = "true"; // it is never disabled, because it would lose the focus
      tell("", false);

      try {
        const problem = await ask();

        if (asked !== revision) {
          return false;
        }

        tell(problem ?? done, problem !== null);

        return problem === null;
      } catch (error) {
        console.error(error);

        if (asked === revision) {
          tell(LOST, true);
        }

        return false;
      } finally {
        isBusy = false;
        button.ariaDisabled = "false";
      }
    },
  };
}

function connectAddForm(
  onAdd: ContactsActions["onAdd"],
  run: ReturnType<typeof createTeller>["run"],
): void {
  const form = findPart("contacts-form");
  const field = findInput("contacts-username");
  const submit = findPart("contacts-add");

  async function add(): Promise<void> {
    const username = field.value.trim();
    const isDone = await run(submit, () => onAdd(username), `Pedido enviado para ${username}.`);

    if (isDone && field.value.trim() === username) {
      field.value = "";
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    add().catch(console.error);
  });
}

/** The number over the button of the window, of who waits for an answer. */
function createBadge(): (asking: number) => void {
  const count = findPart("contacts-count");
  const text = findPart("contacts-count-text");

  return (asking) => {
    setText(count, asking === 0 ? "" : String(asking));
    setText(text, describeAsking(asking));
  };
}

/** What each button about somebody does. */
function createPress(
  actions: ContactsActions,
  run: ReturnType<typeof createTeller>["run"],
): (deed: ContactDeed, contact: ShownContact, pressed: HTMLElement) => void {
  const asks: Record<Exclude<ContactDeed, "enter">, (id: string) => Outcome> = {
    accept: actions.onAccept,
    remove: actions.onRemove,
    invite: actions.onInvite,
  };

  return (deed, contact, pressed) => {
    if (deed === "enter") {
      actions.onEnter(contact.id);

      return;
    }

    run(pressed, () => asks[deed](contact.id), DONE[deed](contact)).catch(console.error);
  };
}

/** What was asked, and how it ended, is only for who saw it. */
function closeWith(dialog: HTMLDialogElement, close: HTMLElement, onClosed: () => void): void {
  close.addEventListener("click", () => {
    dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open) {
      onClosed();
    }
  });
}

/** The window where people find friends, see who is playing and call them. */
export function createContactsWindow(actions: ContactsActions): ContactsWindow {
  const dialog = findDialog();
  const button = findPart("contacts-button");
  const state = findPart("contacts-state");
  const close = findPart("contacts-close");
  const showBadge = createBadge();
  const { reset, run } = createTeller();
  const press = createPress(actions, run);

  function open(): void {
    reset();
    dialog.showModal();
  }

  const showList = createContactList(findPart("contacts-list"), press, () => {
    close.focus();
  });
  // The window tells how it ended, and has the other friends to call too.
  const nearby = createNearby((deed, contact) => {
    if (deed !== "enter") {
      open();
    }

    press(deed, contact, close);
  }, open);

  connectAddForm(actions.onAdd, run);
  button.addEventListener("click", open);
  closeWith(dialog, close, reset);
  findPart("contacts-copy").addEventListener("click", () => {
    dialog.close();
    actions.onCopy();
  });

  return {
    open,
    close() {
      dialog.close();
    },
    show(status) {
      const contacts = status.kind === "ready" ? status.contacts : [];

      showList(contacts);
      nearby.show(contacts, status.kind === "ready" ? "" : describeStatus(status));
      showBadge(contacts.filter((contact) => contact.state === "asking").length);
      setText(state, describeStatus(status));
    },
    showOwner(username) {
      button.hidden = username === null;
      nearby.showOwner(username !== null);
      setText(findPart("contacts-own"), username ?? "");

      if (username === null) {
        reset();
        findInput("contacts-username").value = "";
        dialog.close();
      }
    },
  };
}
