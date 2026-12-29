import { createMatch, type MatchEvent, type PlaceName, stepsIn } from "@nelcota/game";
import {
  AWAY_SECONDS,
  MAX_PLAYERS,
  type PageMessage,
  type ServerMessage,
  STEPS_PER_STATE,
} from "@nelcota/protocol";

import { Inbox } from "./inbox";
import { lookAround } from "./sight";

const AWAY_STEPS = stepsIn(AWAY_SECONDS);

/** The way to the page of somebody. */
export interface Link {
  send: (message: ServerMessage) => void;
  close: () => void;
}

/** The place of one person in a room. Only who has its ticket takes it back. */
export interface Seat {
  readonly id: string;
  readonly ticket: string;
  inbox: Inbox;
  /** Null after the connection was lost. */
  link: Link | null;
  awaySteps: number;
}

/** One match and who plays it. It has no clock: who holds it decides when each step happens. */
export class Room {
  readonly code: string;
  private readonly match = createMatch();
  private readonly seats = new Map<string, Seat>();
  private step = 0;
  private news: MatchEvent[] = [];

  constructor(code: string) {
    this.code = code;
  }

  get isEmpty(): boolean {
    return this.seats.size === 0;
  }

  /** Null when the room is full. */
  enter(place: PlaceName, link: Link): Seat | null {
    const id = this.findFreeId();

    if (id === null) {
      return null;
    }

    const seat = { id, ticket: crypto.randomUUID(), inbox: new Inbox(), link, awaySteps: 0 };

    this.match.join(id, place);
    this.seats.set(seat.ticket, seat);
    this.welcome(seat, link);

    return seat;
  }

  /** Null when nobody has this ticket here, or no longer has. */
  comeBack(ticket: string, link: Link): Seat | null {
    const seat = this.seats.get(ticket);

    if (seat === undefined) {
      return null;
    }

    seat.link?.close(); // the server may notice a lost connection after the person came back
    seat.link = link;
    seat.inbox = new Inbox();
    seat.awaySteps = 0;
    this.welcome(seat, link);

    return seat;
  }

  leave({ id, ticket }: Seat): void {
    this.seats.delete(ticket);
    this.match.leave(id);
  }

  receive({ id, inbox }: Seat, message: Exclude<PageMessage, { kind: "join" }>): void {
    if (message.kind === "travel") {
      this.match.travel(id, message.place);

      return;
    }

    inbox.add(message.commands);
  }

  /** Moves the match by 1/60 of a second, and now and then tells everybody how it is. */
  advance(): void {
    this.dismissAbsent();

    for (const { id, inbox } of this.seats.values()) {
      this.match.command(id, inbox.take());
    }

    this.news.push(...this.match.step());
    this.step += 1;

    if (this.step % STEPS_PER_STATE === 0) {
      this.tellEverybody();
      this.news = [];
    }
  }

  /** Ends the match for who is still here. */
  close(): void {
    for (const { link } of this.seats.values()) {
      link?.close();
    }

    this.seats.clear();
  }

  private welcome({ id, ticket }: Seat, link: Link): void {
    link.send({ kind: "welcome", room: this.code, ticket, you: id });
  }

  private findFreeId(): string | null {
    const taken = new Set([...this.seats.values()].map(({ id }) => id));
    const ids = Array.from({ length: MAX_PLAYERS }, (_, index) => `player-${index + 1}`);

    return ids.find((id) => !taken.has(id)) ?? null;
  }

  private dismissAbsent(): void {
    for (const seat of this.seats.values()) {
      if (seat.link !== null) {
        continue;
      }

      seat.awaySteps += 1;

      if (seat.awaySteps > AWAY_STEPS) {
        this.leave(seat);
      }
    }
  }

  private tellEverybody(): void {
    const people = [...this.seats.values()].map(({ id, link }) => ({ id, isAway: link === null }));

    for (const { id, link, inbox } of this.seats.values()) {
      if (link === null) {
        continue;
      }

      const { done, early } = inbox;
      const own = { step: this.step, done, early, events: this.news };
      const state = lookAround(this.match, id, people, own);

      if (state !== null) {
        link.send({ kind: "state", state });
      }
    }
  }
}
