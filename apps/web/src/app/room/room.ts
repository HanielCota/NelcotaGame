import type { HeroKind } from "@nelcota/game";
import {
  type MatchState,
  MAX_PLAYERS,
  readRoomCode,
  ROOM_PARAMETER,
  type WaitingRoom,
  type Welcome,
} from "@nelcota/protocol";

import { type Company, createFriendsPanel, RETURNING } from "../../hud/friends/friends-panel";
import { createHeroChoice } from "../../hud/lobby/hero-choice";
import { createLobbyScreen, type LobbyScreen } from "../../hud/lobby/lobby-screen";
import { findPart, setText } from "../../hud/page";
import type { Account, Session } from "../../network/accounts";
import { type Connection, connectToRoom, type Ending } from "../../network/connection";
import { findServer } from "../../network/server-address";
import { playLocalMatch } from "../match/local-match";
import { OnlineMatch } from "../match/online-match";
import { ME, type PlayedMatch } from "../match/shown-match";
import { readPlaceOfAddress } from "../place-links";
import { openAccount } from "./account";
import { openContacts } from "./contacts";
import { seatOnly, type Seats } from "./lineup";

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

function readInvite(): string | null {
  return new URLSearchParams(location.search).get(ROOM_PARAMETER);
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
export class Room {
  /** Read on every picture. */
  stage: Stage;
  readonly screen: LobbyScreen;
  private readonly choice = createHeroChoice((hero) => {
    this.choose(hero);
  });
  private readonly lobby = findPart("lobby");
  private readonly hud = findPart("hud");
  private readonly title = findPart("hero-name");
  private readonly status = findPart("status");
  private readonly showCompany: (company: Company) => void;
  private connection: Connection | null = null;
  /** The match of the room, after it starts. */
  private match: OnlineMatch | null = null;
  /** Empty while there is no room. */
  private you = "";
  /** Who waits for a room that is opening. */
  private opening: PromiseWithResolvers<boolean> | null = null;
  /** Null while nobody is signed in, and then nobody plays. */
  private account: Account | null = null;
  private readonly desk = openAccount((account) => {
    this.changeAccount(account);
    findPart("play").focus();
  });
  private readonly contacts = openContacts({
    openRoom: () => this.openRoom(),
    enterRoom: (room) => {
      this.moveTo(room);
    },
    copyInvite: () => {
      this.screen.copyInvite();
    },
  });
  /** Asked while the scene loads, so nobody waits for both. */
  private session: Promise<Session> = this.desk.read();
  private invite = "";
  /** Why this person is alone, when it was not their choice. */
  private problem: string | null = null;
  private people = 0;

  constructor() {
    this.stage = this.standAlone();
    this.screen = createLobbyScreen(MAX_PLAYERS, {
      onCall: () => {
        this.contacts.open();
      },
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
        this.desk.open("change-name");
      },
      onSignUp: () => {
        this.desk.open("sign-up");
      },
      onSignIn: () => {
        this.desk.open("sign-in");
      },
      onRetry: () => {
        this.askAgain().catch(console.error);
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

  /** Shows the room to who is signed in, and asks everybody else for an account. */
  async open(): Promise<void> {
    const session = await this.session;

    if ("problem" in session) {
      this.wait("unreachable");

      return;
    }

    this.changeAccount(session.account);
  }

  private get name(): string {
    return this.account?.name ?? "";
  }

  private async askAgain(): Promise<void> {
    this.wait("checking");
    this.session = this.desk.read();
    await this.open();
  }

  private changeAccount(account: Account | null): void {
    const isNew = this.account === null;

    this.contacts.follow(account?.username ?? null);

    if (account === null) {
      this.connection?.leave();
      this.account = null;
      this.wait("signedOut");

      return;
    }

    this.account = account;

    if (isNew) {
      this.enterAddress();

      return;
    }

    this.tellName();
  }

  /** Nobody plays yet. The invite stays in the address for when they can. */
  private wait(kind: "signedOut" | "checking" | "unreachable"): void {
    this.showStage(this.standAlone());
    this.screen.show({ kind, isInvited: readInvite() !== null });
  }

  /** Goes to the room of the address, if somebody was invited to one. */
  private enterAddress(): void {
    const invite = readInvite();
    const room = invite === null ? null : readRoomCode(invite);

    this.gatherAlone(invite !== null && room === null ? BAD_INVITE : null);

    if (room !== null) {
      this.enter(room);
    }
  }

  /** Leaves everything for the room of a friend. */
  private moveTo(room: string): void {
    this.leaveMatch();
    this.enter(room);
  }

  /** Opens a room, if there is none. False when it did not open. */
  private async openRoom(): Promise<boolean> {
    if (this.you !== "") {
      return true;
    }

    this.opening ??= Promise.withResolvers();

    if (this.connection === null) {
      this.enter(null);
    }

    return await this.opening.promise;
  }

  private finishOpening(hasRoom: boolean): void {
    this.opening?.resolve(hasRoom);
    this.opening = null;
  }

  private tellName(): void {
    this.showOwnName();

    if (this.connection === null) {
      this.screen.show({ kind: "alone", problem: this.problem, nickname: this.name });

      return;
    }

    this.connection.send({ kind: "rename" }); // the room tells everybody, and this page too
  }

  private showOwnName(): void {
    setText(this.title, this.name);
  }

  private enter(room: string | null): void {
    this.screen.show({ kind: "opening" });
    this.connection = connectToRoom(
      findServer(location),
      { room, place: readPlaceOfAddress() ?? "ranch", hero: this.choice.read() },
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
          this.checkSession().catch(console.error);
        },
      },
    );
  }

  /** A browser does not say why a connection did not open. It may be that the account is gone. */
  private async checkSession(): Promise<void> {
    const session = await this.desk.read();

    if ("account" in session && session.account === null) {
      this.changeAccount(null);
    }
  }

  private standAlone(): Stage {
    return { kind: "gathering", seats: seatOnly(this.choice.read()), you: ME };
  }

  /** In a room the server tells everybody, and this page too. */
  private choose(hero: HeroKind): void {
    if (this.connection === null) {
      this.showStage(this.standAlone());

      return;
    }

    this.connection.send({ kind: "choose", hero });
  }

  private start(): void {
    if (this.connection !== null) {
      this.connection.send({ kind: "start" });

      return;
    }

    this.showCompany({ kind: "alone" });
    this.play(playLocalMatch(readPlaceOfAddress() ?? "ranch", this.choice.read()));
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
    // It may have changed while the connection was opening or coming back.
    this.connection?.send({ kind: "choose", hero: this.choice.read() });
    setText(this.status, "");
    this.showOwnName();
    this.finishOpening(true);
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
    this.finishOpening(false);
    writeRoomInAddress(null);
    setText(this.status, "");
    this.showOwnName();
    this.showStage(this.standAlone());
    this.screen.show({ kind: "alone", problem, nickname: this.name });
  }

  private play(match: PlayedMatch): void {
    this.showStage({ kind: "playing", match });
  }

  private showStage(stage: Stage): void {
    // Its words are about the other stage. Friends who come and go do not close it.
    if (stage.kind !== this.stage.kind) {
      closeWindow("menu");
      this.contacts.close();
    }

    this.stage = stage;
    this.lobby.hidden = stage.kind === "playing";
    this.hud.hidden = stage.kind === "gathering";

    if (stage.kind === "gathering") {
      closeMatchWindows();
    }
  }
}
