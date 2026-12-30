import { findPart, setText } from "../page";
import type { LobbyPage, LobbyPages } from "./lobby-pages";
import type { LobbyStatus } from "./lobby-text";

export interface LobbyActions {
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

interface MainButton {
  text: string;
  isWaiting: boolean;
  press: (actions: LobbyActions, pages: LobbyPages) => void;
}

const PLAY: MainButton = {
  text: "Jogar",
  isWaiting: false,
  press({ onPlay }) {
    onPlay();
  },
};

const CHOOSE_WAY: MainButton = {
  text: "Jogar",
  isWaiting: false,
  press(_, pages) {
    pages.open("ways");
    findPart("play-alone").focus();
  },
};

const BACK_TO_ROOM: MainButton = {
  text: "Voltar para a sala",
  isWaiting: false,
  press(_, pages) {
    pages.open("room");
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

/** In these there is a room to leave. */
const IN_ROOM: ReadonlySet<LobbyStatus["kind"]> = new Set(["opening", "returning", "waiting"]);

/** Before these the person has no hero, no friends and nothing to play. */
const WITHOUT_ACCOUNT: ReadonlySet<LobbyStatus["kind"]> = new Set([
  "signedOut",
  "checking",
  "unreachable",
]);

function mainButtonOf(status: LobbyStatus): MainButton {
  switch (status.kind) {
    case "signedOut":
      return SIGN_UP;
    case "unreachable":
      return RETRY;
    case "alone":
      return CHOOSE_WAY;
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

/** Where the person goes by themselves, now that something changed. Null to stay. */
export function nextPageOf(
  before: LobbyStatus["kind"],
  now: LobbyStatus["kind"],
): LobbyPage | null {
  if (WITHOUT_ACCOUNT.has(now)) {
    return "home";
  }

  if (IN_ROOM.has(now)) {
    return IN_ROOM.has(before) ? null : "room";
  }

  return now === "alone" && before !== "alone" ? "home" : null;
}

function connectWay(id: string, choose: () => void, canChoose: () => boolean): void {
  findPart(id).addEventListener("click", () => {
    if (canChoose()) {
      choose();
    }
  });
}

/** What a person does before a match: play, get ready, leave the room and go to another page. */
export function createLobbyButtons(
  actions: LobbyActions,
  pages: LobbyPages,
): (status: LobbyStatus) => void {
  const play = findPart("play");
  const leave = findPart("leave-room");
  const changeHero = findPart("change-hero");
  const signIn = findPart("to-account");
  const tabs = findPart("tabs");
  const ways = [findPart("play-alone"), findPart("play-together")];
  let shown: LobbyStatus = { kind: "checking", isInvited: false };
  let main = RETRY;

  function show(status: LobbyStatus): void {
    const page = pages.readNow();
    const isOutOfRoom = !IN_ROOM.has(status.kind) || page !== "room";

    shown = status;
    main = IN_ROOM.has(status.kind) && page !== "room" ? BACK_TO_ROOM : mainButtonOf(status);
    setText(play, main.text);
    play.ariaDisabled = String(main.isWaiting);
    leave.hidden = isOutOfRoom;
    changeHero.hidden = isOutOfRoom;
    signIn.hidden = status.kind !== "signedOut";
    tabs.hidden = WITHOUT_ACCOUNT.has(status.kind);

    for (const way of ways) {
      way.ariaDisabled = String(status.kind !== "alone");
    }
  }

  function goBy(button: HTMLElement, pageOf: () => LobbyPage): void {
    button.addEventListener("click", () => {
      pages.open(pageOf());
      show(shown);
    });
  }

  // It is never disabled, because it would lose the focus while a friend gets ready.
  play.addEventListener("click", () => {
    if (main.isWaiting) {
      return;
    }

    main.press(actions, pages);
    show(shown);
  });
  leave.addEventListener("click", () => {
    actions.onLeave();
    play.focus();
  });
  signIn.addEventListener("click", actions.onSignIn);
  goBy(findPart("to-home"), () => "home");
  goBy(findPart("to-play"), () => (IN_ROOM.has(shown.kind) ? "room" : "ways"));
  goBy(findPart("to-heroes"), () => "heroes");
  goBy(findPart("to-upgrades"), () => "upgrades");
  goBy(findPart("to-shop"), () => "shop");
  goBy(changeHero, () => "heroes");

  connectWay("play-alone", actions.onPlay, () => shown.kind === "alone");
  connectWay("play-together", actions.onInvite, () => shown.kind === "alone");

  return show;
}
