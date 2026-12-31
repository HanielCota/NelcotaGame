import {
  createMatch,
  type HeroKind,
  type Kit,
  type Match,
  NO_KIT,
  type PlaceName,
  STEP_SECONDS,
  stepsIn,
  type TakeDrink,
} from "@nelcota/game";
import {
  AWAY_SECONDS,
  type PageMessage,
  type Result,
  STEPS_PER_STATE,
  type WaitingRoom,
} from "@nelcota/protocol";

import { describeResults } from "./earnings";
import { Inbox } from "./inbox";
import { tellMatch } from "./match-messages";
import { Round } from "./round";
import type { Link, Seat } from "./seats/seat";
import { describeSeats, isUnchanged, SLOTS } from "./seats/waiting-room";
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

type Waiting = { readonly kind: "waiting"; readonly round: null; told: WaitingRoom | null };

type Phase =
  | Waiting
  | { readonly kind: "playing"; readonly round: Round }
  | { readonly kind: "won"; readonly round: Round; readonly results: Result[] }
  | { readonly kind: "closed"; readonly round: null };

/** People who gather, and then the match that they play. It has no clock: who holds it decides when each step happens. */
export class Room {
  readonly code: string;
  private phase: Phase = { kind: "waiting", round: null, told: null };
  /** How many matches ended here before the one that is played or waited for. */
  private pastMatches = 0;
  private entrants = 0;
  private readonly seats = new Map<string, Seat>();
  private step = 0;
  /** For how long the room waits without anybody. */
  private emptySteps = 0;
  /** For how many steps each account that closed the page may still open it again. */
  private readonly returning = new Map<string, number>();
  private readonly isAlone: boolean;
  private readonly onPrize: (player: string, coins: number) => void;
  private readonly createMatch: typeof openMatch;
  private readonly readKit: (player: string, hero: HeroKind) => Kit;
  private readonly onDrink: (player: string) => number | null;
  /** Null for who plays alone. */
  private readonly talk: Talk | null;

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
    return this.phase.round !== null;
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

  /** Null when the room is full or closed. */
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
    if (this.isAlone && this.phase.kind === "waiting") {
      this.begin();
    }

    const { round } = this.phase;
    round?.match.join(seat.id, place, hero, kit);
    round?.recall(seat);
    this.seats.set(seat.ticket, seat);
    this.welcome(seat, link);

    if (this.isAlone && round !== null) {
      round.tellEverybody(this.step);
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
    if (!this.seats.delete(ticket)) {
      return;
    }

    this.forgetWaiting();
    this.returning.delete(player);
    this.phase.round?.leave(id, player);

    // Somebody else may still be opening their page again.
    if (this.seats.size === 0) {
      this.emptySteps = Math.max(0, ...this.returning.values());
    }
  }

  /** They leave, but the page may be opening again, so the invite has to work for a while. */
  closePage(seat: Seat): void {
    if (this.phase.kind === "closed" || !this.seats.has(seat.ticket)) {
      return;
    }

    this.leave(seat);
    this.returning.set(seat.player, AWAY_STEPS);
    this.emptySteps = this.isAlone ? 0 : AWAY_STEPS;
  }

  /** What does not fit the moment is ignored: the page may not know yet that the match started. */
  receive(seat: Seat, message: Exclude<PageMessage, { kind: "join" | "rename" }>): void {
    if (this.phase.kind === "closed") {
      return;
    }

    switch (message.kind) {
      case "ping":
        seat.link?.send({ kind: "pong", sequence: message.sequence });
        break;
      case "say":
        this.talk?.say(seat, message.text);
        break;
      case "play":
      case "watch":
      case "bless":
        if (this.phase.round !== null) {
          tellMatch(this.phase.round.match, seat, message);
        }

        break;
      default:
        this.receiveLobby(seat, message);
    }
  }

  /** Lets 1/60 of a second pass, and now and then tells everybody how it is. */
  advance(): void {
    if (this.phase.kind === "closed") {
      return;
    }

    this.dismissAbsent();
    this.forgetReturning();
    this.emptySteps = this.seats.size === 0 ? Math.max(this.emptySteps - 1, 0) : 0;

    if (this.isOver) {
      this.close();

      return;
    }

    if (this.phase.kind === "waiting") {
      this.step += 1;
      this.tellWhoWaits(this.phase);

      return;
    }

    this.advanceMatch(this.phase.round);
  }

  /** Ends the match for who is still here. */
  close(): void {
    this.phase = { kind: "closed", round: null };
    this.returning.clear();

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
        this.phase.round?.match.restock(seat.id, drinks);
      }
    }
  }

  private advanceMatch(round: Round): void {
    if (this.isStopped()) {
      round.stoppedSteps += 1;

      if (round.stoppedSteps % STEPS_PER_SIGN === 0) {
        round.broadcast(this.step);
      }

      return;
    }

    round.stoppedSteps = 0;
    this.step += 1;
    round.advance(this.step, this.onPrize);

    if (this.phase.kind === "playing") {
      this.celebrate(round);
    }

    if (this.step % STEPS_PER_STATE === 0) {
      round.broadcast(this.step);
    }
  }

  /** Keep the match for the finale and for people who reconnect after victory. */
  private celebrate(round: Round): void {
    const tallies = round.match.readResults();

    if (tallies === null) {
      return;
    }

    const results = describeResults([...this.seats.values()], tallies);
    this.phase = { kind: "won", round, results };

    for (const seat of this.seats.values()) {
      this.tellResults(seat);
    }
  }

  private tellResults({ link }: Seat): void {
    if (this.phase.kind === "won") {
      link?.send({ kind: "won", results: this.phase.results });
    }
  }

  /**
   * Anybody may ask for it, because nothing is lost in a match that is over. The pages keep the
   * results open for who is still reading them. Who plays alone opens another room instead.
   */
  private gatherAgain(): void {
    if (this.phase.kind !== "won" || this.isAlone) {
      return;
    }

    this.phase = { kind: "waiting", round: null, told: null };
    this.pastMatches += 1;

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

  /** Late lobby messages must never change a match that has already started. */
  private receiveLobby(
    seat: Seat,
    message: Extract<PageMessage, { kind: "choose" | "ready" | "start" | "again" }>,
  ): void {
    if (message.kind === "again") {
      this.gatherAgain();

      return;
    }

    if (this.phase.kind !== "waiting") {
      return;
    }

    switch (message.kind) {
      case "choose":
        seat.hero = message.hero;
        seat.outfit = this.readKit(seat.player, message.hero).outfit;
        break;
      case "ready":
        seat.isReady = message.isReady;
        break;
      case "start":
        this.start(seat);
        break;
    }
  }

  private begin(): Round {
    const round = new Round(this.createMatch(this.takeDrink), this.seats);

    this.phase = { kind: "playing", round };

    return round;
  }

  private start(seat: Seat): void {
    if (seat !== this.findHost() || !this.canStart()) {
      return;
    }

    const { match } = this.begin();

    for (const seat of this.seats.values()) {
      const kit = this.readKit(seat.player, seat.hero);

      seat.outfit = kit.outfit;
      match.join(seat.id, seat.place, seat.hero, kit);
    }
  }

  private welcome({ id, ticket }: Seat, link: Link): void {
    this.forgetWaiting(); // this page knows nothing yet
    link.send({ kind: "welcome", room: this.code, ticket, you: id, match: this.pastMatches });
    this.talk?.recall(link);
  }

  private findFreeSlot(): number | null {
    if (this.phase.kind === "closed" || (this.isAlone && this.seats.size > 0)) {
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

  private forgetWaiting(): void {
    if (this.phase.kind === "waiting") {
      this.phase.told = null;
    }
  }

  private tellWhoWaits(waiting: Waiting): void {
    const room =
      waiting.told !== null && isUnchanged(waiting.told, this.seats.values())
        ? waiting.told
        : this.describeWaiting();

    if (room === waiting.told && this.step % STEPS_PER_SIGN !== 0) {
      return;
    }

    waiting.told = room;

    for (const { link } of this.seats.values()) {
      link?.send({ kind: "waiting", match: this.pastMatches, room });
    }
  }
}
