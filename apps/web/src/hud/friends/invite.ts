import { findPart, setText } from "../page";

const COPY = "Copiar convite";
const COPIED = "Convite copiado";
const COPY_BY_HAND = "Copie à mão";

function findInput(id: string): HTMLInputElement {
  const input = findPart(id);

  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`The part "${id}" of the page is not a field.`);
  }

  return input;
}

export interface Invite {
  /** Null hides it, because there is no room. */
  show: (address: string | null) => void;
  /** Tells if the browser let the page copy it. */
  copy: () => Promise<boolean>;
}

/** The address that brings friends, with the button that copies it. */
export function createInvite(parts: { box: string; address: string; copy: string }): Invite {
  const box = findPart(parts.box);
  const address = findInput(parts.address);
  const button = findPart(parts.copy);

  async function copy(): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(address.value);
      setText(button, COPIED);

      return true;
    } catch (error) {
      console.warn(error); // some browsers only let who is on a safe address copy
      address.select();
      setText(button, COPY_BY_HAND);

      return false;
    }
  }

  button.addEventListener("click", () => {
    copy().catch(console.error);
  });

  return {
    show(invite) {
      box.hidden = invite === null;

      if (invite !== null && address.value !== invite) {
        address.value = invite;
        setText(button, COPY);
      }
    },
    copy,
  };
}
