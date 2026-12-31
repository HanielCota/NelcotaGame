import {
  createMatch,
  type HeroKind,
  type Kit,
  type Match,
  type MatchEvent,
  NO_KIT,
  type PlaceName,
  STEP_SECONDS,
  stepsIn,
  type TakeDrink,
  type Trace,
} from "@nelcota/game";
import {
  AWAY_SECONDS,
  type PageMessage,
  type Result,
  STEPS_PER_STATE,
  type WaitingRoom,
} from "@nelcota/protocol";

import { describeResults, findPrizes } from "./earnings";
import { Inbox } from "./inbox";
import { tellMatch } from "./match-messages";
import type { Link, Seat } from "./seats/seat";
import { describeSeats, isUnchanged, SLOTS } from "./seats/waiting-room";
import { lookAround } from "./sight";
import { Talk } from "./talk";

const AWAY_STEPS = stepsIn(AWAY_SECONDS);

/** While nothing changes in the waiting room, this is enough to tell that the server is there. */
const STEPS_PER_SIGN = stepsIn(1);

interface Newcomer {
  /** The id of their account. */
  player: string;
  /** Where this person arrives when the match starts. */
  place: PlaceName;
  hero: HeroKind;
  /** From their account. */
  nickname: string;
}

/** Nobody guesses where the hearts fall. */
function openMatch(takeDrink: TakeDrink): Match {
  return createMatch(1, crypto.getRandomValues(new Uint32Array(1))[0], takeDrink);
}

interface RoomOptions {
  /** For one person, whose match starts at once and waits while their page is stopped. */
  isAlone?: boolean;
  /** The last boss of a phase fell, and this account receives the coins of the phase. */
  onPrize?: (player: string, coins: number) => void;
  /** What this account bought for this hero. */
  readKit?: (player: string, hero: HeroKind) => Kit;
  /** Take one from this account before the match heals the player. */
  onDrink?: (player: string) => number | null;
  /** A test may bring one that is almost won. */
  createMatch?: typeof openMatch;
}

/** People who gather, and then the match that they play. It has no clock: who holds it decides when each step happens. */
export class Room {
  readonly code: string;
  /** Null while people gather. */
  private match: Match | null = null;
  /** How many matches ended here before the one that is played or waited for. */
  private pastMatches = 0;
  private entrants = 0;
  private readonly seats = new Map<string, Seat>();
  private step = 0;
  /** What the waiting room said last. */
  private told: WaitingRoom | null = null;
  private news: MatchEvent[] = [];
  /** For how long the room waits without anybody. */
  private emptySteps = 0;
  /** For how many steps each account that closed the page may still open it again. */
  private readonly returning = new Map<string, number>();
  /** How each account that left the match was, because opening the page again saves nobody. */
  private readonly traces = new Map<string, Trace>();
  /** For how long the match of one person waits for their page. */
  private stoppedSteps = 0;
  private readonly isAlone: boolean;
  private readonly onPrize: (player: string, coins: number) => void;
  private readonly createMatch: typeof openMatch;
  private readonly readKit: (player: string, hero: HeroKind) => Kit;
  private readonly onDrink: (player: string) => number | null;
  /** Null for who plays alone. */
  private readonly talk: Talk | null;
  /** What each one did, after the match is won. */
  private results: Result[] | null = null;

  constructor(
    code: string,
    {
      isAlone = false,
      onPrize = () => undefined,
      readKit = () => NO_KIT,
      onDrink = () => null,
      createMatch: create = openMatch,
    }: RoomOptions = {},
  ) {
    this.code = code;
    this.isAlone = isAlone;
    this.talk = isAlone ? null : new Talk(this.seats, () => this.step * STEP_SECONDS * 1000);
    this.onPrize = onPrize;
    this.createMatch = create;
    this.readKit = readKit;
    this.onDrink = onDrink;
  }

  get isOver(): boolean {
    return this.seats.size === 0 && this.emptySteps === 0;
  }

  get isPlaying(): boolean {
    return this.match !== null;
  }

  get isFull(): boolean {
    return this.findFreeSlot() === null;
  }

  /** The accounts of who is connected and may be met here. */
  get players(): string[] {
    if (this.isAlone) {
      return [];
    }

    return [...this.seats.values()].filter(({ link }) => link !== null).map(({ player }) => player);
  }

  /** If this account has a place here, or may be opening its page again. */
  expects(player: string): boolean {
    return (
      !this.isOver &&
      (this.returning.has(player) ||
        [...this.seats.values()].some((seat) => seat.player === player))
    );
  }

  /** Null when the room is full. */
  enter({ player, place, hero, nickname }: Newcomer, link: Link): Seat | null {
    const slot = this.findFreeSlot();

    if (slot === null) {
      return null;
    }

    const kit = this.readKit(player, hero);
    this.entrants += 1;

    const seat: Seat = {
      id: `player-${this.entrants}`,
      slot,
      ticket: crypto.randomUUID(),
      player,
      place,
      nickname,
      hero,
      outfit: kit.outfit,
      isReady: false,
      inbox: new Inbox(),
      link,
      awaySteps: 0,
    };

    // A solo match starts with the kit we just read. A group may change it while waiting.
    if (this.isAlone) {
      this.match ??= this.createMatch(this.takeDrink);
    }

    this.match?.join(seat.id, place, hero, kit);
    this.match?.recall(seat.id, this.traces.get(player) ?? null);
    this.traces.delete(player);
    this.seats.set(seat.ticket, seat);
    this.welcome(seat, link);

    if (this.isAlone && this.match !== null) {
      this.tellEverybody(this.match);
    }

    this.tellResults(seat);

    return seat;
  }

  /** Null when nobody has this ticket here, or no longer has. */
  comeBack({ ticket, player }: Pick<Seat, "ticket" | "player">, link: Link): Seat | null {
    const seat = this.seats.get(ticket);

    if (seat?.player !== player) {
      return null;
    }

    const previous = seat.link;

    seat.link = link;
    previous?.close("notAllowed"); // the previous page must not try to reclaim this seat
    seat.inbox = new Inbox();
    seat.awaySteps = 0;
    this.welcome(seat, link);
    this.tellResults(seat);

    return seat;
  }

  leave({ id, ticket, player }: Seat): void {
    this.seats.delete(ticket);
    this.told = null;
    this.returning.delete(player);

    const trace = this.match?.leave(id) ?? null;

    if (trace !== null) {
      this.traces.set(player, trace);
    }

    // Somebody else may still be opening their page again.
    if (this.seats.size === 0) {
      this.emptySteps = Math.max(0, ...this.returning.values());
    }
  }

  /** They leave, but the page may be opening again, so the invite has to work for a while. */
  closePage(seat: Seat): void {
    this.leave(seat);
    this.returning.set(seat.player, AWAY_STEPS);
    this.emptySteps = this.isAlone ? 0 : AWAY_STEPS;
  }

  /** What does not fit the moment is ignored: the page may not know yet that the match started. */
  receive(seat: Seat, message: Exclude<PageMessage, { kind: "join" | "rename" }>): void {
    switch (message.kind) {
      case "ping":
        seat.link?.send({ kind: "pong", sequence: message.sequence });
        break;
      case "choose":
        this.choose(seat, message.hero);
        break;
      case "ready":
        seat.isReady = message.isReady;
        break;
      case "start":
        this.start(seat);
        break;
      case "say":
        this.talk?.say(seat, message.text);
        break;
      case "again":
        this.gatherAgain();
        break;
      default:
        if (this.match !== null) {
          tellMatch(this.match, seat, message);
        }

        break;
    }
  }

  /** Lets 1/60 of a second pass, and now and then tells everybody how it is. */
  advance(): void {
    this.dismissAbsent();
    this.forgetReturning();
    this.emptySteps = this.seats.size === 0 ? Math.max(this.emptySteps - 1, 0) : 0;

    if (this.match !== null && this.isStopped()) {
      this.tellNowAndThen(this.match);

      return;
    }

    this.stoppedSteps = 0;
    this.step += 1;

    if (this.match === null) {
      this.tellWhoWaits();

      return;
    }

    this.advanceMatch(this.match);
  }

  /** Ends the match for who is still here. */
  close(): void {
    for (const { link } of this.seats.values()) {
      link?.close();
    }

    this.seats.clear();
    this.emptySteps = 0;
  }

  /** Tells the coins to the pages of who received them, by the id of the account. */
  tellCoins(balances: ReadonlyMap<string, number>): void {
    for (const { player, link } of this.seats.values()) {
      const coins = balances.get(player);

      if (coins !== undefined) {
        link?.send({ kind: "coins", coins });
      }
    }
  }

  /** How many drinks this account still has. */
  restock(player: string, drinks: number): void {
    for (const seat of this.seats.values()) {
      if (seat.player === player) {
        this.match?.restock(seat.id, drinks);
      }
    }
  }

  private advanceMatch(match: Match): void {
    for (const { id, inbox } of this.seats.values()) {
      const command = inbox.take();

      match.command(id, command, this.step - (inbox.seen ?? this.step));
    }

    const events = match.step();

    this.news.push(...events);

    for (const [player, coins] of findPrizes(events, this.seats.values())) {
      this.traces.delete(player); // what their other window left here was paid too
      this.onPrize(player, coins);
    }

    this.celebrate(match);

    if (this.step % STEPS_PER_STATE === 0) {
      this.tellEverybody(match);
      this.news = [];
    }
  }

  /** Once, when the results of the match come. */
  private celebrate(match: Match): void {
    const tallies = match.readResults();

    if (tallies === null || this.results !== null) {
      return;
    }

    this.results = describeResults([...this.seats.values()], tallies);

    for (const seat of this.seats.values()) {
      this.tellResults(seat);
    }
  }

  private tellResults({ link }: Seat): void {
    if (this.results !== null) {
      link?.send({ kind: "won", results: this.results });
    }
  }

  /**
   * Anybody may ask for it, because nothing is lost in a match that is over. The pages keep the
   * results open for who is still reading them. Who plays alone opens another room instead.
   */
  private gatherAgain(): void {
    if (this.results === null || this.isAlone) {
      return;
    }

    this.match = null;
    this.pastMatches += 1;
    this.results = null;
    this.news = [];
    this.told = null;

    for (const seat of this.seats.values()) {
      seat.isReady = false;
      seat.inbox = new Inbox();
    }
  }

  /** Who plays alone opened the menu, looks at another window or lost the connection. */
  private isStopped(): boolean {
    return this.isAlone && [...this.seats.values()].every(({ inbox }) => inbox.isSilent);
  }

  /** Enough for the page to know that the server is there. */
  private tellNowAndThen(match: Match): void {
    this.stoppedSteps += 1;

    if (this.stoppedSteps % STEPS_PER_SIGN === 0) {
      this.tellEverybody(match);
      this.news = [];
    }
  }

  private readonly takeDrink = (who: string): number | null => {
    const seat = this.findSeat(who);

    return seat === undefined ? null : this.onDrink(seat.player);
  };

  private findSeat(who: string): Seat | undefined {
    return [...this.seats.values()].find(({ id }) => id === who);
  }

  private findHost(): Seat | undefined {
    return [...this.seats.values()].find(({ link }) => link !== null);
  }

  /** Who lost the connection is not waited for, and finds the match when they come back. */
  private canStart(): boolean {
    const host = this.findHost();

    return [...this.seats.values()].every(
      (seat) => seat === host || seat.isReady || seat.link === null,
    );
  }

  /** Nobody becomes another hero in the middle of a match. The same one again may wear something new. */
  private choose(seat: Seat, hero: HeroKind): void {
    if (this.match === null) {
      seat.hero = hero;
      seat.outfit = this.readKit(seat.player, hero).outfit;
    }
  }

  private start(seat: Seat): void {
    if (this.match !== null || seat !== this.findHost() || !this.canStart()) {
      return;
    }

    this.match = this.createMatch(this.takeDrink);
    this.traces.clear();

    for (const seat of this.seats.values()) {
      const kit = this.readKit(seat.player, seat.hero);

      seat.outfit = kit.outfit;
      this.match.join(seat.id, seat.place, seat.hero, kit);
    }
  }

  private welcome({ id, ticket }: Seat, link: Link): void {
    this.told = null; // this page knows nothing yet
    link.send({ kind: "welcome", room: this.code, ticket, you: id, match: this.pastMatches });
    this.talk?.recall(link);
  }

  private findFreeSlot(): number | null {
    if (this.isAlone && this.seats.size > 0) {
      return null;
    }

    const taken = new Set([...this.seats.values()].map(({ slot }) => slot));

    return SLOTS.find((slot) => !taken.has(slot)) ?? null;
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

  private forgetReturning(): void {
    for (const [player, steps] of this.returning) {
      this.returning.set(player, steps - 1);

      if (steps <= 1) {
        this.returning.delete(player);
      }
    }
  }

  private describeWaiting(): WaitingRoom {
    return {
      seats: describeSeats([...this.seats.values()], this.findHost()),
      canStart: this.canStart(),
    };
  }

  private tellWhoWaits(): void {
    const room =
      this.told !== null && isUnchanged(this.told, this.seats.values())
        ? this.told
        : this.describeWaiting();

    if (room === this.told && this.step % STEPS_PER_SIGN !== 0) {
      return;
    }

    this.told = room;

    for (const { link } of this.seats.values()) {
      link?.send({ kind: "waiting", match: this.pastMatches, room });
    }
  }

  private tellEverybody(match: Match): void {
    const people = [...this.seats.values()].map(({ id, nickname, link }) => ({
      id,
      nickname,
      isAway: link === null,
    }));

    for (const { id, link, inbox } of this.seats.values()) {
      if (link === null) {
        continue;
      }

      const { done, early, watching } = inbox;
      const own = { step: this.step, done, early, watching, events: this.news };
      const state = lookAround(match, id, people, own);

      if (state !== null) {
        link.send({ kind: "state", state });
      }
    }
  }
}
