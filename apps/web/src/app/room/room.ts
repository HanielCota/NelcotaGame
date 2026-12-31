import type { HeroKind, OutfitName } from "@nelcota/game";
import { MAX_PLAYERS, type Profile, readRoomCode } from "@nelcota/protocol";

import { type Company, createFriendsPanel, RETURNING } from "../../hud/friends/friends-panel";
import { createHeroChoice } from "../../hud/lobby/hero-choice";
import { createLobbyScreen, type LobbyScreen } from "../../hud/lobby/lobby-screen";
import { findPart, setText } from "../../hud/page";
import { createVictoryWindow } from "../../hud/victory/victory-window";
import type { Account, Session } from "../../network/accounts";
import type { Connection, Ending } from "../../network/connection";
import type { ProfileLine } from "../../network/profile";
import type { PlayedMatch } from "../match/shown-match";
import { Belongings } from "../profile/belongings";
import type { PreferenceDesk } from "../profile/preferences";
import { openAccount } from "./account";
import { openContacts } from "./contacts";
import { readInvite, writeRoomInAddress } from "./room-address";
import { RoomVisit } from "./room-visit";
import { openTalk } from "./talk";

const BAD_INVITE = "Este convite não está completo. Peça o endereço de novo.";

const PROBLEMS: Record<Ending, string> = {
  noRoom: "Esta sala não existe mais. Convide de novo para abrir outra.",
  roomFull: `Esta sala está cheia. Cabem ${MAX_PLAYERS} pessoas.`,
  serverFull: "O servidor está cheio agora. Tente de novo daqui a pouco.",
  unreachable: "O servidor do jogo não respondeu. Tente de novo daqui a pouco.",
  lost: "A sala fechou ou a conexão não voltou. Jogue ou convide de novo para abrir outra.",
};

/** What the page shows now: the screens before the match, or a match. */
export type Stage =
  | { kind: "gathering"; hero: HeroKind; outfit: OutfitName | null }
  | { kind: "playing"; match: PlayedMatch; readPing: Connection["readPing"] };

/** Where this person is. Each one holds only what exists while they are there. */
type Where =
  /** Nobody is signed in, and then nobody plays. */
  | { readonly kind: "outside" }
  /** In no room. The problem is why, when it was not their choice. */
  | { readonly kind: "alone"; readonly name: string; readonly problem: string | null }
  | {
      readonly kind: "visiting";
      readonly name: string;
      readonly visit: RoomVisit;
      /** Friends do not enter the room of a match alone. */
      readonly isAlone: boolean;
    };

/** Who is signed in, when the page opens. */
interface Arrival {
  readonly session: Session;
  /** Null when nobody is signed in, or when the server did not tell it. */
  readonly profile: Profile | null;
}

function closeWindow(id: string): void {
  const dialog = findPart(id);

  if (dialog instanceof HTMLDialogElement) {
    dialog.close();
  }
}

/** What was open in the match would stay over the room, where nothing closes it anymore. */
function closeMatchWindows(): void {
  findPart("friends").hidePopover();
  findPart("world-map").hidePopover();
  closeWindow("fallen");
}

/** Everything about who plays together: the screen of the room and the start of the match. */
export class Room {
  /** Read on every picture. */
  stage: Stage;
  private readonly screen: LobbyScreen;
  private readonly profiles: ProfileLine;
  private readonly preferences: PreferenceDesk;
  private readonly belongings: Belongings;
  private readonly choice = createHeroChoice((hero) => {
    this.preferences.change({ hero });
    this.belongings.showHero(hero);
    this.choose(hero);
  });
  private readonly lobby = findPart("lobby");
  private readonly hud = findPart("hud");
  private readonly title = findPart("hero-name");
  private readonly status = findPart("status");
  private readonly showCompany: (company: Company) => void;
  private where: Where = { kind: "outside" };
  private account: Account | null = null;
  private readonly desk = openAccount((account) => {
    this.changeAccount(account, () => this.profiles.read()).catch(console.error);
    findPart("play").focus();
  });
  private readonly contacts = openContacts({
    onRevoked: () => {
      this.checkSession().catch(console.error);
    },
    openRoom: () => this.openRoom(),
    enterRoom: (room) => {
      this.moveTo(room);
    },
    copyInvite: () => {
      this.screen.copyInvite();
    },
  });
  private readonly victory = createVictoryWindow({
    onAgain: () => {
      this.playAgain();
    },
    onLeave: () => {
      this.leaveMatch();
    },
  });
  /** The chat of the room, before and during the match. */
  readonly talk = openTalk(
    (message) => this.where.kind === "visiting" && this.where.visit.send(message),
  );
  /** Asked while the scene loads, so nobody waits for both. */
  private arrival: Promise<Arrival>;

  constructor(profiles: ProfileLine, preferences: PreferenceDesk) {
    this.profiles = profiles;
    this.preferences = preferences;
    this.belongings = new Belongings(profiles, this.choice.read(), () => {
      this.choose(this.choice.read());
    });
    this.arrival = this.arrive();
    this.stage = this.gather();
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
    this.showCompany = createFriendsPanel(() => {
      this.leaveMatch();
    });
  }

  /** The results cover the match, which goes on without this person. */
  get isCelebrating(): boolean {
    return this.victory.isOpen();
  }

  /** Back to the screen before the match. */
  leaveMatch(): void {
    closeWindow("victory");
    this.leave();
    findPart("play").focus();
  }

  /** Shows the room to who is signed in, and asks everybody else for an account. */
  async open(): Promise<void> {
    const { arrival } = this;
    const { session, profile } = await arrival;

    if (arrival !== this.arrival) {
      return;
    }

    if ("problem" in session) {
      this.wait("unreachable");

      return;
    }

    await this.changeAccount(session.account, () => Promise.resolve(profile));
  }

  private async arrive(): Promise<Arrival> {
    // Start handling a rejection now, even if the scene fails before open() can await it.
    try {
      return await this.readArrival();
    } catch (error) {
      console.error(error);

      return { session: { problem: "unreachable" }, profile: null };
    }
  }

  private async readArrival(): Promise<Arrival> {
    const session = await this.desk.read();

    if ("problem" in session || session.account === null) {
      return { session, profile: null };
    }

    this.profiles.follow(session.account.id);

    return { session, profile: await this.profiles.read() };
  }

  private async askAgain(): Promise<void> {
    this.wait("checking");
    this.arrival = this.arrive();
    await this.open();
  }

  private followAccount(account: Account | null): void {
    if (this.account !== null && account !== null && account.id !== this.account.id) {
      this.contacts.follow(null);
      this.forgetProfile();
      this.wait("checking");
    }

    this.account = account;
    this.profiles.follow(account?.id ?? null);
    this.contacts.follow(account?.username ?? null);
  }

  private async changeAccount(
    account: Account | null,
    readProfile: ProfileLine["read"],
  ): Promise<void> {
    this.followAccount(account);

    if (account === null) {
      this.forgetProfile();
      this.wait("signedOut");

      return;
    }

    if (this.where.kind !== "outside") {
      this.rename(account.name);

      return;
    }

    this.wait("checking");

    const profile = await readProfile();

    // Meanwhile they may have left the account.
    if (account !== this.account) {
      return;
    }

    if (profile === null) {
      this.wait("unreachable");

      return;
    }

    this.preferences.signIn(profile.preferences);
    this.choice.show(profile.preferences.hero);
    this.belongings.showHero(this.choice.read());
    this.belongings.show(profile);
    this.enterAddress(account.name);
  }

  /** The next person of this page finds nothing of the last one. */
  private forgetProfile(): void {
    this.preferences.signOut();
    this.choice.show(null);
    this.belongings.show(null);
  }

  /** Nobody plays yet. The invite stays in the address for when they can. */
  private wait(kind: "signedOut" | "checking" | "unreachable"): void {
    closeWindow("victory");
    this.endVisit();
    this.where = { kind: "outside" };
    this.showStage(this.gather());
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

    const { where } = this;

    return (
      where.kind === "visiting" &&
      !where.isAlone &&
      (await where.visit.hasOpened) &&
      this.where.kind === "visiting" &&
      this.where.visit === where.visit
    );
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
  private enter(room: string | null, isAlone = false): void {
    if (this.where.kind !== "alone") {
      return;
    }

    const { name } = this.where;

    writeRoomInAddress(room); // who opens the page again before the room answers is still invited
    this.screen.show({ kind: isAlone ? "starting" : "opening" });
    this.where = { kind: "visiting", name, visit: this.visit(room, isAlone), isAlone };
  }

  private visit(room: string | null, isAlone: boolean): RoomVisit {
    const destination = { room, isAlone, readHero: this.choice.read };

    return new RoomVisit(destination, {
      onWelcome: () => {
        setText(this.status, "");
      },
      onWaiting: ({ seats, canStart }, { you, invite }) => {
        const wasPlaying = this.stage.kind === "playing";

        this.showStage(this.gather());
        this.screen.show({ kind: "waiting", invite, you, seats, canStart });

        if (wasPlaying) {
          findPart("play").focus();
        }
      },
      onMatch: (match, readPing) => {
        this.showStage({ kind: "playing", match, readPing });
      },
      onCompany: this.showCompany,
      onWon: (results, you) => {
        this.victory.show(results, you, !isAlone);
      },
      onCoins: (coins) => {
        this.belongings.showCoins(coins);
      },
      onTalk: this.talk.hear,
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
    const { account } = this;
    const session = await this.desk.read();

    if (this.account === account && "account" in session && session.account?.id !== account?.id) {
      await this.changeAccount(session.account, this.profiles.read);
    }
  }

  private gather(): Stage {
    const hero = this.choice.read();

    return { kind: "gathering", hero, outfit: this.belongings.readOutfit(hero) };
  }

  /** In a room the server tells everybody, and this page too. */
  private choose(hero: HeroKind): void {
    if (this.where.kind === "visiting") {
      this.where.visit.send({ kind: "choose", hero });

      return;
    }

    this.showStage(this.gather());
  }

  private start(): void {
    if (this.where.kind === "visiting") {
      this.where.visit.send({ kind: "start" });

      return;
    }

    this.enter(null, true);
  }

  /** Who won alone starts at once. Friends gather first, because somebody may want another hero. */
  private playAgain(): void {
    if (this.where.kind === "visiting" && this.where.isAlone) {
      this.leave();
      this.enter(null, true);

      return;
    }

    if (this.where.kind === "visiting" && this.stage.kind === "playing") {
      this.where.visit.send({ kind: "again" });
    }

    findPart("play").focus();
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

    this.talk.leave();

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
    this.showStage(this.gather());
    this.screen.show({ kind: "alone", problem, nickname: name });
  }

  private showStage(stage: Stage): void {
    const isBack = this.stage.kind === "playing" && stage.kind === "gathering";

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

    if (isBack) {
      this.belongings.refresh().catch(console.error);
    }
  }
}
