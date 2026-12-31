import type { Match, MatchEvent, Trace } from "@nelcota/game";

import { findPrizes } from "./earnings";
import type { Seat } from "./seats/seat";
import { lookAround } from "./sight";

/** A rematch starts with fresh input, events and return positions. Only the seats carry over. */
export class Round {
  readonly match: Match;
  private readonly seats: ReadonlyMap<string, Seat>;
  private readonly traces = new Map<string, Trace>();
  private news: MatchEvent[] = [];
  stoppedSteps = 0;

  constructor(match: Match, seats: ReadonlyMap<string, Seat>) {
    this.match = match;
    this.seats = seats;
  }

  recall({ id, player }: Seat): void {
    this.match.recall(id, this.traces.get(player) ?? null);
    this.traces.delete(player);
  }

  leave(id: string, player: string): void {
    const trace = this.match.leave(id);

    if (trace !== null) {
      this.traces.set(player, trace);
    }
  }

  advance(step: number, onPrize: (player: string, coins: number) => void): void {
    const { match } = this;

    for (const { id, inbox } of this.seats.values()) {
      const command = inbox.take();

      match.command(id, command, step - (inbox.seen ?? step));
    }

    const events = match.step();

    this.news.push(...events);

    for (const [player, coins] of findPrizes(events, this.seats.values())) {
      this.traces.delete(player); // what their other window left here was paid too
      onPrize(player, coins);
    }
  }

  /** A solo arrival gets an immediate state, even between broadcasts. */
  tellEverybody(step: number): void {
    const { match } = this;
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
      const own = { step, done, early, watching, events: this.news };
      const state = lookAround(match, id, people, own);

      if (state !== null) {
        link.send({ kind: "state", state });
      }
    }
  }

  broadcast(step: number): void {
    this.tellEverybody(step);
    this.news = [];
  }
}
