import type { HeroKind } from "@nelcota/game";
import { MAX_PLAYERS, readRoomCode } from "@nelcota/protocol";

import { type Company, createFriendsPanel, RETURNING } from "../../hud/friends/friends-panel";
import { createHeroChoice } from "../../hud/lobby/hero-choice";
import { createLobbyScreen, type LobbyScreen } from "../../hud/lobby/lobby-screen";
import { findPart, setText } from "../../hud/page";
import type { Account, Session } from "../../network/accounts";
import type { Ending } from "../../network/connection";
import { playLocalMatch } from "../match/local-match";
import { ME, type PlayedMatch } from "../match/shown-match";
import { readPlaceOfAddress } from "../place-links";
import { openAccount } from "./account";
import { openContacts } from "./contacts";
import { seatOnly, type Seats } from "./lineup";
import { readInvite, writeRoomInAddress } from "./room-address";
import { RoomVisit } from "./room-visit";

const BAD_INVITE = "Este convite não está completo. Peça o endereço de novo.";

const PROBLEMS: Record<Ending, string> = {
  noRoom: "Esta sala não existe mais. Convide de novo para abrir outra.",
  roomFull: `Esta sala está cheia. Cabem ${MAX_PLAYERS} pessoas.`,
  serverFull: "O servidor está cheio agora. Tente de novo daqui a pouco.",
  unreachable: "O servidor do jogo não respondeu. Você ainda pode jogar só.",
  lost: "A sala fechou ou a conexão não voltou. Convide de novo para abrir outra.",
};

/** What the page shows now: people who wait, or a match. */
export type Stage =
  { kind: "gathering"; seats: Seats; you: string } | { kind: "playing"; match: PlayedMatch };

/** Where this person is. Each one holds only what exists while they are there. */
type Where =
  /** Nobody is signed in, and then nobody plays. */
  | { readonly kind: "outside" }
  /** In no room. The problem is why, when it was not their choice. */
  | { readonly kind: "alone"; readonly name: string; readonly problem: string | null }
  | { readonly kind: "visiting"; readonly name: string; readonly visit: RoomVisit };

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

/** Everything about who plays together: the screen of the room and the start of the match. */
export class Room {
  /** Read on every picture. */
  stage: Stage;
  readonly placeSpots: LobbyScreen["placeSpots"];
  private readonly screen: LobbyScreen;
  private readonly choice = createHeroChoice((hero) => {
    this.choose(hero);
  });
  private readonly lobby = findPart("lobby");
  private readonly hud = findPart("hud");
  private readonly title = findPart("hero-name");
  private readonly status = findPart("status");
  private readonly showCompany: (company: Company) => void;
  private where: Where = { kind: "outside" };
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

  constructor() {
    this.stage = this.standAlone();
    this.screen = createLobbyScreen(MAX_PLAYERS, {
      onCall: () => {
        this.contacts.open();
      },
      onInvite: () => {
        this.openRoom().catch(console.error);
      },
      onPlay: () => {
        this.start();
      },
      onReady: (isReady) => {
        if (this.where.kind === "visiting") {
          this.where.visit.send({ kind: "ready", isReady });
        }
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
    this.placeSpots = this.screen.placeSpots;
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

  private async askAgain(): Promise<void> {
    this.wait("checking");
    this.session = this.desk.read();
    await this.open();
  }

  private changeAccount(account: Account | null): void {
    this.contacts.follow(account?.username ?? null);

    if (account === null) {
      this.wait("signedOut");

      return;
    }

    if (this.where.kind === "outside") {
      this.enterAddress(account.name);

      return;
    }

    this.rename(account.name);
  }

  /** Nobody plays yet. The invite stays in the address for when they can. */
  private wait(kind: "signedOut" | "checking" | "unreachable"): void {
    this.endVisit();
    this.where = { kind: "outside" };
    this.showStage(this.standAlone());
    this.screen.show({ kind, isInvited: readInvite() !== null });
  }

  /** Goes to the room of the address, if somebody was invited to one. */
  private enterAddress(name: string): void {
    const invite = readInvite();
    const room = invite === null ? null : readRoomCode(invite);

    this.gatherAlone(name, invite !== null && room === null ? BAD_INVITE : null);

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
    if (this.where.kind === "alone") {
      this.enter(null);
    }

    return this.where.kind === "visiting" && (await this.where.visit.hasOpened);
  }

  private rename(name: string): void {
    setText(this.title, name);

    if (this.where.kind === "visiting") {
      this.where = { ...this.where, name };
      this.where.visit.send({ kind: "rename" }); // the room tells everybody, and this page too

      return;
    }

    if (this.where.kind === "alone") {
      this.where = { ...this.where, name };
      this.screen.show({ kind: "alone", problem: this.where.problem, nickname: name });
    }
  }

  /** Only who is in no room enters one. */
  private enter(room: string | null): void {
    if (this.where.kind !== "alone") {
      return;
    }

    const { name } = this.where;

    this.screen.show({ kind: "opening" });
    this.where = { kind: "visiting", name, visit: this.visit(room) };
  }

  private visit(room: string | null): RoomVisit {
    return new RoomVisit(room, this.choice.read, {
      onWelcome: () => {
        setText(this.status, "");
      },
      onWaiting: ({ seats, canStart }, { you, invite }) => {
        this.showStage({ kind: "gathering", seats, you });
        this.screen.show({ kind: "waiting", invite, you, seats, canStart });
      },
      onMatch: (match) => {
        this.play(match);
      },
      onCompany: this.showCompany,
      onTrouble: (isPlaying) => {
        this.tellTrouble(isPlaying);
      },
      onEnd: (ending) => {
        this.leave(PROBLEMS[ending]);
        this.checkSession().catch(console.error);
      },
    });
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
    if (this.where.kind === "visiting") {
      this.where.visit.send({ kind: "choose", hero });

      return;
    }

    this.showStage(this.standAlone());
  }

  private start(): void {
    if (this.where.kind === "visiting") {
      this.where.visit.send({ kind: "start" });

      return;
    }

    this.showCompany({ kind: "alone" });
    this.play(playLocalMatch(readPlaceOfAddress() ?? "ranch", this.choice.read()));
  }

  private leave(problem: string | null = null): void {
    if (this.where.kind === "outside") {
      return;
    }

    this.endVisit();
    this.gatherAlone(this.where.name, problem);
  }

  private endVisit(): void {
    if (this.where.kind === "visiting") {
      this.where.visit.leave();
    }

    setText(this.status, "");
  }

  private tellTrouble(isPlaying: boolean): void {
    if (isPlaying) {
      setText(this.status, RETURNING);

      return;
    }

    this.screen.show({ kind: "returning" });
  }

  private gatherAlone(name: string, problem: string | null): void {
    this.where = { kind: "alone", name, problem };
    writeRoomInAddress(null);
    setText(this.title, name);
    this.showStage(this.standAlone());
    this.screen.show({ kind: "alone", problem, nickname: name });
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
