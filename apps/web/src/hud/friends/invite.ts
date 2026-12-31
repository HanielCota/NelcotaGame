import { findInput, findPart, setText } from "../page";

const COPY = "Copiar convite";
const COPIED = "Convite copiado";
const COPY_BY_HAND = "Copie à mão";

export interface Invite {
  /** Null hides it, because there is no room. */
  show: (address: string | null) => void;
  /** Null if another room or a later copy has superseded this one. */
  copy: () => Promise<boolean | null>;
}

/** The address that brings friends, with the button that copies it. */
export function createInvite(parts: { box: string; address: string; copy: string }): Invite {
  const box = findPart(parts.box);
  const address = findInput(parts.address);
  const button = findPart(parts.copy);
  let revision = 0;

  async function copy(): Promise<boolean | null> {
    if (box.hidden === true || address.value === "") {
      return null;
    }

    const asked = ++revision;

    try {
      await navigator.clipboard.writeText(address.value);

      if (asked !== revision) {
        return null;
      }

      setText(button, COPIED);

      return true;
    } catch (error) {
      if (asked !== revision) {
        return null;
      }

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

      if (address.value !== (invite ?? "")) {
        revision += 1;
        address.value = invite ?? "";
        setText(button, COPY);
      }
    },
    copy,
  };
}
