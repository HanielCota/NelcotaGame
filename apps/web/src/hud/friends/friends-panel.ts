import { findPart, setText } from "../page";

/** Where the person of this page is playing. */
export type RoomStatus =
  /** Alone, sometimes because a room closed or did not open. */
  | { kind: "alone"; problem: string | null }
  | { kind: "opening" }
  | { kind: "together"; invite: string; people: number; most: number }
  | { kind: "returning" };

interface PanelActions {
  onOpen: () => void;
  onLeave: () => void;
}

const ALONE = "Crie uma sala e mande o convite. Cabem até 4 pessoas.";
const OPENING = "Entrando na sala…";
/** Also shown over the game, because the window is closed most of the time. */
export const RETURNING = "A conexão caiu. Voltando para a sala…";
const COPY = "Copiar convite";
const COPIED = "Convite copiado";
const COPY_BY_HAND = "Copie o endereço acima";

function describe(status: RoomStatus): string {
  switch (status.kind) {
    case "alone":
      return status.problem ?? ALONE;
    case "opening":
      return OPENING;
    case "returning":
      return RETURNING;
    case "together":
      return status.people === 1
        ? "Você está só na sala. Mande o convite para os amigos."
        : `${status.people} de ${status.most} pessoas na sala.`;
  }
}

function describeButton(status: RoomStatus): string {
  return status.kind === "together" ? `Amigos ${status.people}/${status.most}` : "Amigos";
}

function findInput(id: string): HTMLInputElement {
  const input = findPart(id);

  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`The part "${id}" of the page is not a field.`);
  }

  return input;
}

/** The window where people open a room, invite friends and leave. */
export function createFriendsPanel({
  onOpen,
  onLeave,
}: PanelActions): (status: RoomStatus) => void {
  const panel = findPart("friends");
  const button = findPart("friends-button");
  const text = findPart("friends-text");
  const invite = findPart("invite");
  const address = findInput("invite-address");
  const copy = findPart("copy-invite");
  const open = findPart("open-room");
  const leave = findPart("leave-room");

  async function copyInvite(): Promise<void> {
    try {
      await navigator.clipboard.writeText(address.value);
      setText(copy, COPIED);
    } catch (error) {
      console.warn(error); // some browsers only let who is on a safe address copy
      address.select();
      setText(copy, COPY_BY_HAND);
    }
  }

  // Where a keyboard goes on from when the button that it had pressed is not there anymore.
  const mainPart = { alone: open, opening: panel, returning: panel, together: copy };
  let shown: RoomStatus["kind"] = "alone";

  open.addEventListener("click", onOpen);
  leave.addEventListener("click", onLeave);
  copy.addEventListener("click", () => {
    copyInvite().catch(console.error);
  });

  return (status) => {
    const isTogether = status.kind === "together";
    const isFocusLost = status.kind !== shown && panel.contains(document.activeElement);

    shown = status.kind;

    setText(text, describe(status));
    setText(button, describeButton(status));
    invite.hidden = !isTogether;
    copy.hidden = !isTogether;
    open.hidden = status.kind !== "alone";
    leave.hidden = status.kind === "alone";

    if (isTogether && address.value !== status.invite) {
      address.value = status.invite;
      setText(copy, COPY);
    }

    if (isFocusLost) {
      mainPart[status.kind].focus();
    }

    // Who came by an invitation did not open this window, and has to know what happened.
    if (status.kind === "alone" && status.problem !== null) {
      panel.showPopover();
    }
  };
}
