import { createInvite } from "../friends/invite";
import { findPart, setText } from "../page";
import { createLobbyButtons, type LobbyActions, nextPageOf } from "./lobby-buttons";
import { createLobbyPages } from "./lobby-pages";
import { describeLobby, type LobbyStatus } from "./lobby-text";
import { createSpots } from "./spots";

export interface LobbyScreen {
  show: (status: LobbyStatus) => void;
  /** Copies the address of the room, and opens one first if there is none. */
  copyInvite: () => void;
}

function sameInvite(before: LobbyStatus, now: LobbyStatus): boolean {
  return before.kind === "waiting" && now.kind === "waiting" && before.invite === now.invite;
}

/** The screens before a match: the home, how to play, the room of the friends and the heroes. */
export function createLobbyScreen(places: number, actions: LobbyActions): LobbyScreen {
  const text = findPart("lobby-text");
  const pages = createLobbyPages();
  const showButtons = createLobbyButtons(actions, pages);
  const invite = createInvite({
    box: "lobby-invite",
    address: "lobby-address",
    copy: "lobby-copy",
  });
  const spots = createSpots(findPart("spots"), {
    onInvite: actions.onCall,
    onRename: actions.onRename,
  });
  const nobody = Array.from({ length: places }, () => null);
  let isCopying = false;
  /** Who asked for it from the window of the friends does not see the button of the address. */
  let hasCopied = false;
  let last: LobbyStatus = { kind: "checking", isInvited: false };

  async function copyInvite(): Promise<void> {
    const copied = await invite.copy();

    if (copied !== null) {
      hasCopied = copied;
      setText(text, describeLobby(last, hasCopied));
    }
  }

  return {
    show(status) {
      const isWaiting = status.kind === "waiting";
      const page = nextPageOf(last.kind, status.kind);

      hasCopied &&= sameInvite(last, status);
      last = status;
      setText(text, describeLobby(status, hasCopied));

      if (page !== null) {
        pages.open(page);
      }

      showButtons(status);
      invite.show(isWaiting ? status.invite : null);

      if (status.kind === "opening") {
        spots.show(nobody, "");
      }

      if (isWaiting) {
        spots.show(status.seats, status.you);
      }

      if (isWaiting && isCopying) {
        copyInvite().catch(console.error);
      }

      isCopying &&= status.kind === "opening";
    },
    // One press opens the room and copies the invite as soon as there is one.
    copyInvite() {
      if (last.kind === "waiting") {
        copyInvite().catch(console.error);

        return;
      }

      isCopying = true;
      actions.onInvite();
    },
  };
}
