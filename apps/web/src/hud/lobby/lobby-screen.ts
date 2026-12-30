import { createInvite } from "../friends/invite";
import { findPart, setText } from "../page";
import { describeLobby, type LobbyStatus, type Waiter } from "./lobby-text";
import { createSpots, type Spots } from "./spots";

interface LobbyActions {
  /** Shows the friends who may come. */
  onCall: () => void;
  /** Opens a room, if there is none. */
  onInvite: () => void;
  onPlay: () => void;
  onReady: (isReady: boolean) => void;
  onLeave: () => void;
  onRename: () => void;
  onSignUp: () => void;
  onSignIn: () => void;
  /** The server did not answer who is signed in. */
  onRetry: () => void;
}

export interface LobbyScreen {
  show: (status: LobbyStatus) => void;
  /** Copies the address of the room, and opens one first if there is none. */
  copyInvite: () => void;
  placeSpots: Spots["place"];
}

/** Without a room there is only one person, who starts whenever they want. */
const ALONE: Waiter = { id: "", nickname: "", isHost: false, isReady: true, isAway: false };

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

const SIGN_UP: MainButton = {
  text: "Criar conta",
  isWaiting: false,
  press({ onSignUp }) {
    onSignUp();
  },
};

const RETRY: MainButton = {
  text: "Tentar de novo",
  isWaiting: false,
  press({ onRetry }) {
    onRetry();
  },
};

function mainButtonOf(status: LobbyStatus): MainButton {
  switch (status.kind) {
    case "signedOut":
      return SIGN_UP;
    case "unreachable":
      return RETRY;
    case "alone":
      return PLAY;
    case "checking":
    case "opening":
    case "starting":
    case "returning":
      return { ...PLAY, isWaiting: true };
    case "waiting":
      return waitingButtonOf(status);
  }
}

function waitingButtonOf(status: Extract<LobbyStatus, { kind: "waiting" }>): MainButton {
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

/** In these there is a room to leave. */
const IN_ROOM: ReadonlySet<LobbyStatus["kind"]> = new Set(["opening", "returning", "waiting"]);

/** Before these the person has no name to show, and nobody to invite. */
const WITHOUT_ACCOUNT: ReadonlySet<LobbyStatus["kind"]> = new Set([
  "signedOut",
  "checking",
  "unreachable",
]);

/** What a person does here: who they play with, and the buttons to play, to get ready and to leave. */
function createMainButtons(actions: LobbyActions): (status: LobbyStatus) => void {
  const play = findPart("play");
  const leave = findPart("leave-room");
  const signIn = findPart("to-account");
  const heroes = findPart("hero-choice");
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
  signIn.addEventListener("click", actions.onSignIn);

  return (status) => {
    main = mainButtonOf(status);
    setText(play, main.text);
    play.ariaDisabled = String(main.isWaiting);
    leave.hidden = !IN_ROOM.has(status.kind);
    signIn.hidden = status.kind !== "signedOut";
    heroes.hidden = WITHOUT_ACCOUNT.has(status.kind);
  };
}

/** The screen where friends gather before a match. */
export function createLobbyScreen(places: number, actions: LobbyActions): LobbyScreen {
  const text = findPart("lobby-text");
  const list = findPart("spots");
  const showButtons = createMainButtons(actions);
  const invite = createInvite({
    box: "lobby-invite",
    address: "lobby-address",
    copy: "lobby-copy",
  });
  const empty = Array.from({ length: places - 1 }, () => null);
  let hasRoom = false;
  let isCopying = false;
  /** Who asked for it from the window of the friends does not see the button of the address. */
  let hasCopied = false;
  let last: LobbyStatus = { kind: "alone", problem: null, nickname: "" };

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

  const spots = createSpots(list, {
    onInvite: actions.onCall,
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
      list.hidden = WITHOUT_ACCOUNT.has(status.kind);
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
    copyInvite: inviteSomebody,
    placeSpots: spots.place,
  };
}
