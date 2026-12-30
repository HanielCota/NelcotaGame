import type { ShownContact } from "./contact-text";

/** What can be done with somebody of the list. */
export type ContactDeed = "accept" | "remove" | "invite" | "enter";

export interface MainDeed {
  readonly deed: ContactDeed;
  readonly text: string;
}

/** What people most want to do with this person now. Null when there is nothing. */
export function mainDeedOf({ state, isCalling }: ShownContact): MainDeed | null {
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
