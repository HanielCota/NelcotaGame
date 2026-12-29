import {
  type MatchState,
  MAX_NICKNAME,
  MAX_PLAYERS,
  readNickname,
  readRoomCode,
  ROOM_PARAMETER,
  type WaitingRoom,
  type Welcome,
} from "@nelcota/protocol";

import { nameOfPlayer } from "../../hud/friends/friend-names";
import { type Company, createFriendsPanel, RETURNING } from "../../hud/friends/friends-panel";
import { createLobbyScreen, type LobbyScreen } from "../../hud/lobby/lobby-screen";
import { createNicknameWindow } from "../../hud/lobby/nickname-window";
import { findPart, setText } from "../../hud/page";
import { type Connection, connectToRoom, type Ending } from "../../network/connection";
import { findServer } from "../../network/server-address";
import { playLocalMatch } from "../match/local-match";
import { OnlineMatch } from "../match/online-match";
import { ME, type PlayedMatch } from "../match/shown-match";
import { readPlaceOfAddress } from "../place-links";
import { openAccount } from "./account";
import { loadNickname, saveNickname } from "./kept-nickname";
import { ONLY_ME, type Seats } from "./lineup";

const BAD_INVITE = "Este convite não está completo. Peça o endereço de novo.";

const PROBLEMS: Record<Ending, string> = {
  noRoom: "Esta sala não existe mais. Convide de novo para abrir outra.",
  roomFull: `Esta sala está cheia. Cabem ${MAX_PLAYERS} pessoas.`,
  serverFull: "O servidor está cheio agora. Tente de novo daqui a pouco.",
  unreachable: "O servidor do jogo não respondeu. Você ainda pode jogar só.",
  lost: "A sala fechou ou a conexão não voltou. Convide de novo para abrir outra.",
};

function writeRoomInAddress(room: string | null): string {
  const address = new URL(location.href);

  address.searchParams.delete(ROOM_PARAMETER);

  if (room !== null) {
    address.searchParams.set(ROOM_PARAMETER, room);
  }

  history.replaceState(null, "", address);
  address.hash = ""; // the place where this person is does not matter to who is invited

  return address.href;
}

/** What the page shows now: people who wait, or a match. */
export type Stage =
  { kind: "gathering"; seats: Seats; you: string } | { kind: "playing"; match: PlayedMatch };

function closeWindow(id: string): void {
  const dialog = findPart(id);

  if (dialog instanceof HTMLDialogElement) {
    dialog.close();
  }
}

/** What was open in the match would stay over the room, where nothing closes it anymore. */
function closeMatchWindows(): void {
  findPart("friends").hidePopover();
  findPart("places").hidePopover();
  findPart("world-map").hidePopover();
  closeWindow("fallen");
}

/** Everything about who plays together: the screen of the room, the address and the start of the match. */
class Room {
  /** Read on every picture. */
  stage: Stage = { kind: "gathering", seats: ONLY_ME, you: ME };
  readonly screen: LobbyScreen;
  private readonly lobby = findPart("lobby");
  private readonly hud = findPart("hud");
  private readonly title = findPart("hero-name");
  private readonly status = findPart("status");
  private readonly showCompany: (company: Company) => void;
  private connection: Connection | null = null;
  /** The match of the room, after it starts. */
  private match: OnlineMatch | null = null;
  private you = "";
  /** What the person chose in this browser. */
  private nickname = loadNickname();
  /** The username of who is signed in, for when there is no nickname. */
  private username: string | null = null;
  private invite = "";
  /** Why this person is alone, when it was not their choice. */
  private problem: string | null = null;
  private people = 0;

  constructor() {
    const openNickname = createNicknameWindow({
      mostLetters: MAX_NICKNAME,
      read: readNickname,
      onChoose: (nickname) => {
        this.rename(nickname);
      },
    });

    this.screen = createLobbyScreen(MAX_PLAYERS, {
      onInvite: () => {
        this.enter(null);
      },
      onPlay: () => {
        this.start();
      },
      onReady: (isReady) => {
        this.connection?.send({ kind: "ready", isReady });
      },
      onLeave: () => {
        this.leave();
      },
      onRename: () => {
        openNickname(this.name);
      },
    });
    this.showCompany = createFriendsPanel(() => {
      this.leaveMatch();
    });
  }

  /** Back to the screen before the match. */
  leaveMatch(): void {
    this.leave();
    findPart("play").focus();
  }

  /** Shows the room, and goes to the one of the address if somebody was invited to it. */
  open(): void {
    const invite = new URLSearchParams(location.search).get(ROOM_PARAMETER);
    const room = invite === null ? null : readRoomCode(invite);

    this.gatherAlone(invite !== null && room === null ? BAD_INVITE : null);

    if (room !== null) {
      this.enter(room);
    }
  }

  /** Null when nobody is signed in. */
  signIn(username: string | null): void {
    this.username = username;
    this.tellName();
  }

  private get name(): string | null {
    return this.nickname ?? this.username;
  }

  private rename(nickname: string | null): void {
    this.nickname = nickname;
    saveNickname(nickname);
    this.tellName();
  }

  private tellName(): void {
    this.showOwnName();

    if (this.connection === null) {
      this.screen.show({ kind: "alone", problem: this.problem, nickname: this.name });

      return;
    }

    this.connection.send({ kind: "rename", nickname: this.name }); // the room tells everybody, and this page too
  }

  private showOwnName(): void {
    setText(this.title, nameOfPlayer({ id: this.you, nickname: this.name }));
  }

  private enter(room: string | null): void {
    this.screen.show({ kind: "opening" });
    this.connection = connectToRoom(
      findServer(location),
      { room, place: readPlaceOfAddress() ?? "ranch", nickname: this.name },
      {
        onWelcome: (welcome) => {
          this.settle(welcome);
        },
        onWaiting: (waiting) => {
          this.gather(waiting);
        },
        onState: (state) => {
          this.receive(state);
        },
        onTrouble: () => {
          this.tellTrouble();
        },
        onEnd: (ending) => {
          this.gatherAlone(PROBLEMS[ending]);
        },
      },
    );
  }

  private start(): void {
    if (this.connection !== null) {
      this.connection.send({ kind: "start" });

      return;
    }

    this.showCompany({ kind: "alone" });
    this.play(playLocalMatch(readPlaceOfAddress() ?? "ranch"));
  }

  private leave(): void {
    this.connection?.leave();
    this.gatherAlone(null);
  }

  private settle({ room, you }: Welcome): void {
    this.you = you;
    this.people = 0; // the next state tells who is here
    this.invite = writeRoomInAddress(room);
    this.match?.restart(you);
    setText(this.status, "");
    this.showOwnName();
  }

  private tellTrouble(): void {
    if (this.match === null) {
      this.screen.show({ kind: "returning" });

      return;
    }

    this.showCompany({ kind: "returning" });
    setText(this.status, RETURNING);
  }

  private gather({ seats, canStart }: WaitingRoom): void {
    this.showStage({ kind: "gathering", seats, you: this.you });
    this.screen.show({ kind: "waiting", invite: this.invite, you: this.you, seats, canStart });
  }

  private receive(state: MatchState): void {
    const people = state.friends.length + 1;

    if (people !== this.people) {
      this.people = people;
      this.showCompany({ kind: "together", invite: this.invite, people, most: MAX_PLAYERS });
    }

    if (this.match !== null) {
      this.match.receive(state);

      return;
    }

    this.match = new OnlineMatch(state, this.you, (message) => {
      this.connection?.send(message);
    });
    this.play(this.match);
  }

  private gatherAlone(problem: string | null): void {
    this.problem = problem;
    this.connection = null;
    this.match = null;
    this.you = "";
    writeRoomInAddress(null);
    setText(this.status, "");
    this.showOwnName();
    this.showStage({ kind: "gathering", seats: ONLY_ME, you: ME });
    this.screen.show({ kind: "alone", problem, nickname: this.name });
  }

  private play(match: PlayedMatch): void {
    this.showStage({ kind: "playing", match });
  }

  private showStage(stage: Stage): void {
    // Its words are about the other stage. Friends who come and go do not close it.
    if (stage.kind !== this.stage.kind) {
      closeWindow("menu");
    }

    this.stage = stage;
    this.lobby.hidden = stage.kind === "playing";
    this.hud.hidden = stage.kind === "gathering";

    if (stage.kind === "gathering") {
      closeMatchWindows();
    }
  }
}

export type { Room };

/** Lets people gather and play together. */
export function createRoom(): Room {
  const room = new Room();

  openAccount((username) => {
    room.signIn(username);
  });

  return room;
}
