import { findPart, setText } from "../page";
import { countPresent, describeContact, type ShownContact, sortContacts } from "./contact-text";
import { type ContactDeed, type MainDeed, mainDeedOf } from "./main-deed";

/** The others are in the window of the friends. */
const SHOWN = 4;

const NOBODY = "Você ainda não adicionou ninguém.";

interface Line {
  readonly object: HTMLElement;
  show: (contact: ShownContact | null) => void;
}

type Press = (deed: ContactDeed, contact: ShownContact) => void;

/** The color of the letter of somebody, which is always the same one. */
const COLORS = ["#c5406b", "#5b46ab", "#1c7a78", "#b04a12", "#3a7233"] as const;

const LETTERS = new Intl.Segmenter("pt-BR");

function firstLetterOf(name: string): string {
  const [first] = LETTERS.segment(name);

  return first?.segment ?? "";
}

function colorOf(name: string): string {
  let sum = 0;

  for (let index = 0; index < name.length; index += 1) {
    sum += name.charCodeAt(index);
  }

  return COLORS[sum % COLORS.length] ?? COLORS[0];
}

function createText(className: string): HTMLElement {
  const text = document.createElement("p");

  text.className = className;

  return text;
}

function createLine(press: Press): Line {
  const object = document.createElement("li");
  const letter = createText("letter");
  const name = createText("who");
  const about = createText("about");
  const button = document.createElement("button");
  let shown: { contact: ShownContact; main: MainDeed } | null = null;

  letter.ariaHidden = "true";
  button.type = "button";
  button.className = "button";
  button.addEventListener("click", () => {
    if (shown !== null) {
      press(shown.main.deed, shown.contact);
    }
  });
  object.append(letter, name, about, button);

  return {
    object,
    show(contact) {
      const main = contact === null ? null : mainDeedOf(contact);

      object.hidden = contact === null;
      button.hidden = main === null;
      shown = contact === null || main === null ? null : { contact, main };

      if (contact === null) {
        return;
      }

      object.toggleAttribute("data-away", contact.state === "offline");
      object.style.setProperty("--hero", colorOf(contact.name));
      setText(letter, firstLetterOf(contact.name));
      setText(name, contact.name);
      setText(about, describeContact(contact));
      setText(button, main?.text ?? "");
      button.ariaLabel = `${main?.text ?? ""} ${contact.name}`;
    },
  };
}

export interface Nearby {
  /** The text is why there is nobody to show, when it is not that nobody was added. */
  show: (contacts: readonly ShownContact[], text: string) => void;
  showOwner: (isSignedIn: boolean) => void;
}

/** The first friends, beside who plays in the home. Each press goes on in the window of all of them. */
export function createNearby(press: Press, open: () => void): Nearby {
  const panel = findPart("nearby");
  const count = findPart("nearby-count");
  const state = findPart("nearby-state");
  const lines = Array.from({ length: SHOWN }, () => createLine(press));

  findPart("nearby-list").append(...lines.map(({ object }) => object));
  findPart("nearby-open").addEventListener("click", open);

  return {
    show(contacts, text) {
      const sorted = sortContacts(contacts);
      const reason = text === "" && contacts.length === 0 ? NOBODY : text;

      setText(count, `${countPresent(contacts)} online`);
      count.hidden = contacts.length === 0;
      setText(state, reason);
      state.hidden = reason === "";

      for (const [index, line] of lines.entries()) {
        line.show(sorted[index] ?? null);
      }
    },
    showOwner(isSignedIn) {
      panel.hidden = !isSignedIn;
    },
  };
}
