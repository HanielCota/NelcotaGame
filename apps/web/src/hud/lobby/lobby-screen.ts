import { createInvite } from "../friends/invite";
import { findPart, setText } from "../page";
import { describeLobby, type LobbyStatus, type Waiter } from "./lobby-text";
import { createSpots, type Spots } from "./spots";

interface LobbyActions {
  /** Opens a room, if there is none. */
  onInvite: () => void;
  onPlay: () => void;
  onReady: (isReady: boolean) => void;
  onLeave: () => void;
  onRename: () => void;
}

export interface LobbyScreen {
  show: (status: LobbyStatus) => void;
  placeSpots: Spots["place"];
}

/** Without a room there is only one person, who starts whenever they want. */
const ALONE: Waiter = { id: "", nickname: null, isHost: false, isReady: true, isAway: false };

interface MainButton {
  text: string;
  isWaiting: boolean;
  press: (actions: LobbyActions) => void;
}

const PLAY: MainButton = {
  text: "Jogar",
  isWaiting: false,
  press({ onPlay }) {
    onPlay();
  },
};

function mainButtonOf(status: LobbyStatus): MainButton {
  if (status.kind === "alone") {
    return PLAY;
  }

  if (status.kind !== "waiting") {
    return { ...PLAY, isWaiting: true };
  }

  const me = status.seats.find((seat) => seat?.id === status.you);

  if (me === undefined || me === null || me.isHost) {
    return { ...PLAY, isWaiting: !status.canStart };
  }

  return {
    text: me.isReady ? "Ainda não estou pronto" : "Estou pronto",
    isWaiting: false,
    press({ onReady }) {
      onReady(!me.isReady);
    },
  };
}

/** The big button, which plays or tells that somebody is ready, and the one that leaves the room. */
function createMainButtons(actions: LobbyActions): (status: LobbyStatus) => void {
  const play = findPart("play");
  const leave = findPart("leave-room");
  let main = PLAY;

  // It is never disabled, because it would lose the focus while a friend gets ready.
  play.addEventListener("click", () => {
    if (!main.isWaiting) {
      main.press(actions);
    }
  });
  leave.addEventListener("click", () => {
    actions.onLeave();
    play.focus();
  });

  return (status) => {
    main = mainButtonOf(status);
    setText(play, main.text);
    play.ariaDisabled = String(main.isWaiting);
    leave.hidden = status.kind === "alone";
  };
}

/** The screen where friends gather before a match. */
export function createLobbyScreen(places: number, actions: LobbyActions): LobbyScreen {
  const text = findPart("lobby-text");
  const showButtons = createMainButtons(actions);
  const invite = createInvite({
    box: "lobby-invite",
    address: "lobby-address",
    copy: "lobby-copy",
  });
  const empty = Array.from({ length: places - 1 }, () => null);
  let hasRoom = false;
  let isCopying = false;
  /** Who pressed an empty place looks at it, and not at the button of the address. */
  let hasCopied = false;
  let last: LobbyStatus = { kind: "alone", problem: null, nickname: null };

  function copyInvite(): void {
    invite
      .copy()
      .then((isCopied) => {
        hasCopied = isCopied;
        setText(text, describeLobby(last, hasCopied));
      })
      .catch(console.error);
  }

  // One press opens the room and copies the invite as soon as there is one.
  function inviteSomebody(): void {
    if (hasRoom) {
      copyInvite();

      return;
    }

    isCopying = true;
    actions.onInvite();
  }

  const spots = createSpots(findPart("spots"), {
    onInvite: inviteSomebody,
    onRename: actions.onRename,
  });

  return {
    show(status) {
      const isWaiting = status.kind === "waiting";

      hasRoom = isWaiting;
      last = status;
      hasCopied &&= isWaiting;
      setText(text, describeLobby(status, hasCopied));
      showButtons(status);
      invite.show(isWaiting ? status.invite : null);

      if (status.kind === "alone") {
        spots.show([{ ...ALONE, nickname: status.nickname }, ...empty], ALONE.id);
      }

      if (isWaiting) {
        spots.show(status.seats, status.you);
      }

      if (isWaiting && isCopying) {
        copyInvite();
      }

      isCopying &&= status.kind === "opening";
    },
    placeSpots: spots.place,
  };
}
