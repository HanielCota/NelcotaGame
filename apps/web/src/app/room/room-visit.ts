import type { HeroKind } from "@nelcota/game";
import {
  type MatchState,
  MAX_PLAYERS,
  type PageMessage,
  type Result,
  type TalkNews,
  type WaitingRoom,
  type Welcome,
} from "@nelcota/protocol";

import type { Company } from "../../hud/friends/friends-panel";
import { type Connection, connectToRoom, type Ending } from "../../network/connection";
import { findServer } from "../../network/server-address";
import { OnlineMatch } from "../match/online-match";
import type { PlayedMatch } from "../match/shown-match";
import { writeRoomInAddress } from "./room-address";

/** Who this person is in the room, and the address that brings friends to it. */
export interface Seat {
  readonly you: string;
  readonly invite: string;
}

interface VisitListener {
  /** The room is open, for the first time or after the connection came back. */
  onWelcome: () => void;
  onWaiting: (room: WaitingRoom, seat: Seat) => void;
  onMatch: (match: PlayedMatch, readPing: Connection["readPing"]) => void;
  onCompany: (company: Company) => void;
  /** Once for each match that is won. */
  onWon: (results: readonly Result[], you: string) => void;
  onCoins: (coins: number) => void;
  onTalk: (news: TalkNews, you: string) => void;
  /** The connection fell, and it is already trying again. */
  onTrouble: (isPlaying: boolean) => void;
  /** Nothing else happens after this. */
  onEnd: (ending: Ending) => void;
}

/** The place and the match of this person in a room. They exist only while they are in it. */
interface Inside extends Seat {
  /** The number of the match in this room, which tells when another one took its place. */
  number: number;
  /** Null while people gather. */
  match: OnlineMatch | null;
  /** How many were there in the last state. */
  people: number;
  /** The results of this match already arrived. A new connection brings them again. */
  isWon: boolean;
}

/** Which room to enter, and with whom. */
interface Destination {
  /** Null opens a new one. */
  readonly room: string | null;
  /** Nobody else enters the new one, and its match starts at once. */
  readonly isAlone: boolean;
  readonly readHero: () => HeroKind;
}

/** One visit to a room, from when it starts to open until this person leaves it. */
export class RoomVisit {
  private readonly listener: VisitListener;
  private readonly destination: Destination;
  private readonly connection: Connection;
  private readonly opening = Promise.withResolvers<boolean>();
  /** Null until the room opens. */
  private inside: Inside | null = null;

  constructor(
    destination: Destination,
    listener: VisitListener,
    connect: typeof connectToRoom = connectToRoom,
  ) {
    const { room, isAlone, readHero } = destination;

    this.listener = listener;
    this.destination = destination;
    this.connection = connect(
      findServer(location),
      { room, place: "ranch", hero: readHero(), isAlone },
      {
        onWelcome: (welcome) => {
          this.settle(welcome);
        },
        onWaiting: (waiting, number) => {
          this.gather(waiting, number);
        },
        onState: (state) => {
          this.receive(state);
        },
        onWon: (results) => {
          this.celebrate(results);
        },
        onCoins: (coins) => {
          this.listener.onCoins(coins);
        },
        onTalk: (news) => {
          this.listener.onTalk(news, this.inside?.you ?? "");
        },
        onTrouble: () => {
          this.tellTrouble();
        },
        onEnd: (ending) => {
          this.opening.resolve(false);
          this.listener.onEnd(ending);
        },
      },
    );
  }

  /** False when the room did not open. */
  get hasOpened(): Promise<boolean> {
    return this.opening.promise;
  }

  /** False when the connection is down. */
  send(message: PageMessage): boolean {
    return this.connection.send(message);
  }

  leave(): void {
    this.connection.leave();
    this.opening.resolve(false);
  }

  private settle({ room, you, match: number }: Welcome): void {
    // While this person was away, the others may have finished the match and started another one.
    const before = this.inside?.number === number ? this.inside : null;
    const match = before?.match ?? null;
    const { isAlone, readHero } = this.destination;

    match?.restart(you);
    this.inside = {
      you,
      invite: writeRoomInAddress(isAlone ? null : room), // nobody else enters that one
      match,
      people: 0, // the next state tells who is here
      isWon: before?.isWon ?? false,
      number,
    };
    // It may have changed while the connection was opening or coming back.
    this.send({ kind: "choose", hero: readHero() });
    this.listener.onWelcome();
    this.opening.resolve(true);
  }

  /** Before the match, and again after a match that was won. */
  private gather(waiting: WaitingRoom, number: number): void {
    const { inside } = this;

    if (inside === null) {
      return;
    }

    inside.number = number;
    inside.match = null;
    inside.people = 0;
    inside.isWon = false;
    this.listener.onWaiting(waiting, inside);
  }

  private celebrate(results: readonly Result[]): void {
    const { inside } = this;

    if (inside === null || inside.isWon) {
      return;
    }

    inside.isWon = true;
    this.listener.onWon(results, inside.you);
  }

  private tellTrouble(): void {
    const isPlaying = this.inside !== null && this.inside.match !== null;

    if (isPlaying) {
      this.listener.onCompany({ kind: "returning" });
    }

    this.listener.onTrouble(isPlaying);
  }

  private receive(state: MatchState): void {
    const { inside } = this;

    if (inside === null) {
      return;
    }

    const people = state.friends.length + 1;

    if (people !== inside.people) {
      inside.people = people;
      this.listener.onCompany(this.describeCompany(inside.invite, people));
    }

    if (inside.match !== null) {
      inside.match.receive(state);

      return;
    }

    inside.match = new OnlineMatch(
      state,
      { you: inside.you, isShared: !this.destination.isAlone },
      (message) => {
        this.send(message);
      },
    );
    this.listener.onMatch(inside.match, this.connection.readPing);
  }

  private describeCompany(invite: string, people: number): Company {
    return this.destination.isAlone
      ? { kind: "alone" }
      : { kind: "together", invite, people, most: MAX_PLAYERS };
  }
}
