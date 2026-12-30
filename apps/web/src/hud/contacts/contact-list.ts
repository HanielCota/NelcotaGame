import { setText } from "../page";
import { describeContact, type ShownContact, sortContacts } from "./contact-text";

/** What can be done with somebody of the list. */
export type ContactDeed = "accept" | "remove" | "invite" | "enter";

type Press = (deed: ContactDeed, contact: ShownContact, button: HTMLElement) => void;

interface Row {
  readonly object: HTMLElement;
  show: (contact: ShownContact) => void;
}

interface MainDeed {
  deed: ContactDeed;
  text: string;
}

/** What people most want to do with this person now. Null when there is nothing. */
function mainDeedOf({ state, isCalling }: ShownContact): MainDeed | null {
  if (isCalling) {
    return { deed: "enter", text: "Entrar" };
  }

  switch (state) {
    case "asking":
      return { deed: "accept", text: "Aceitar" };
    case "online":
    case "gathering":
    case "playing":
      return { deed: "invite", text: "Convidar" };
    case "asked":
    case "offline":
      return null;
  }
}

function removeTextOf({ state }: ShownContact): string {
  switch (state) {
    case "asking":
      return "Recusar";
    case "asked":
      return "Cancelar";
    case "offline":
    case "online":
    case "gathering":
    case "playing":
      return "Remover";
  }
}

/** Only a friendship that exists is worth a second press before it ends. */
function needsSecondPress({ state }: ShownContact): boolean {
  return state !== "asking" && state !== "asked";
}

function createButton(className: string): HTMLButtonElement {
  const button = document.createElement("button");

  button.type = "button";
  button.className = className;

  return button;
}

function createRow(first: ShownContact, press: Press): Row {
  const object = document.createElement("li");
  const name = document.createElement("p");
  const about = document.createElement("p");
  const main = createButton("button");
  const remove = createButton("button quiet");
  let contact = first;
  let isSure = false;

  function showRemove(): void {
    const text = removeTextOf(contact);

    setText(remove, isSure ? "Remover mesmo?" : text);
    remove.ariaLabel = isSure ? `Remover ${contact.name} mesmo?` : `${text} ${contact.name}`;
    remove.classList.toggle("delete", isSure);
  }

  name.className = "who";
  about.className = "about";
  main.addEventListener("click", () => {
    const deed = mainDeedOf(contact)?.deed;

    if (deed !== undefined) {
      press(deed, contact, main);
    }
  });
  remove.addEventListener("click", () => {
    if (needsSecondPress(contact) && !isSure) {
      isSure = true;
      showRemove();

      return;
    }

    press("remove", contact, remove);
  });
  remove.addEventListener("blur", () => {
    isSure = false;
    showRemove();
  });
  object.append(name, about, main, remove);

  return {
    object,
    show(changed) {
      const deed = mainDeedOf(changed);

      contact = changed;
      object.dataset["state"] = changed.isCalling ? "calling" : changed.state;
      setText(name, changed.name);
      setText(about, `${changed.username} · ${describeContact(changed)}`);
      main.hidden = deed === null;
      main.classList.toggle("main", deed !== null && deed.deed !== "invite");
      setText(main, deed?.text ?? "");
      main.ariaLabel = `${deed?.text ?? ""} ${changed.name}`;
      showRemove();
    },
  };
}

/** The friends, in the order of what matters now. The focus stays with the same person when they move. */
export function createContactList(
  list: HTMLElement,
  press: Press,
  /** Gives the focus to something else, after its owner left the list. */
  onLostFocus: () => void,
): (contacts: readonly ShownContact[]) => void {
  let rows = new Map<string, Row>();

  return (contacts) => {
    const focused = document.activeElement;
    const hadFocus = focused instanceof HTMLElement && list.contains(focused);
    const sorted = sortContacts(contacts);
    const isSameOrder = sorted.map(({ id }) => id).join() === [...rows.keys()].join();

    rows = new Map(
      sorted.map((contact) => {
        const row = rows.get(contact.id) ?? createRow(contact, press);

        row.show(contact);

        return [contact.id, row];
      }),
    );

    if (!isSameOrder) {
      list.replaceChildren(...[...rows.values()].map(({ object }) => object));
    }

    if (!hadFocus) {
      return;
    }

    if (list.contains(focused) && focused.checkVisibility()) {
      focused.focus();

      return;
    }

    onLostFocus();
  };
}
