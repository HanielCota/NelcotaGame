import type { MatchEvent } from "@nelcota/game";

/** Enough to walk to the next enemy, but not to rest. */
export const HOLD_SECONDS = 3;

/** The hits in a row of somebody. */
export interface Combo {
  readonly hits: number;
  /** How much is left of the time for the next hit, from 0 to 1. */
  readonly share: number;
}

export interface ComboCounter {
  /** Forgets the hits of the last match. */
  start: () => void;
  /** Lets this time pass, and then counts what happened. */
  count: (events: readonly MatchEvent[], seconds: number) => Combo;
}

/**
 * Counts the hits in a row of one person, one for each foe that a blow reached. A pause that is too
 * long or a blow that they take ends it. It only tells what happened: the rules never read it.
 */
export function createComboCounter(me: string): ComboCounter {
  let hits = 0;
  let secondsLeft = 0;

  function start(): void {
    hits = 0;
    secondsLeft = 0;
  }

  return {
    start,
    count(events, seconds) {
      secondsLeft -= seconds;

      if (secondsLeft <= 0) {
        start();
      }

      for (const event of events) {
        if (event.kind === "hit" && event.who === me) {
          hits += 1;
          secondsLeft = HOLD_SECONDS;
        }

        if (event.kind === "hurt" && event.who === me) {
          start();
        }
      }

      return { hits, share: secondsLeft / HOLD_SECONDS };
    },
  };
}
