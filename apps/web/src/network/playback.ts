import { approach, type MatchEvent, STEPS_PER_SECOND } from "@nelcota/game";

/** The world is drawn this far in the past, so there is always a next state to walk to. */
const DELAY_STEPS = 6;

/** Farther than this from where it should be, the time jumps instead of running. */
const JUMP_STEPS = 30;
const FIX_PER_SECOND = 1.5;

/** Two seconds. A page that nobody looks at keeps receiving, and nobody misses what it drops. */
export const MOST_STATES = 40;

interface Recorded {
  readonly step: number;
  readonly events: readonly MatchEvent[];
}

/** A moment between two states. */
export interface PlayedMoment<State> {
  before: State;
  after: State;
  /** Where it is between them, from 0 to 1. */
  share: number;
  /** Steps until the second one. */
  lag: number;
  /** What happened since the last moment. */
  events: MatchEvent[];
}

/** Plays the states of the server a little late, at the pace of the match and not of the network. */
export class Playback<State extends Recorded> {
  private readonly states: State[];
  private head: number;

  constructor(first: State) {
    this.states = [first];
    this.head = first.step;
  }

  /** The step of the match that is drawn now. */
  get step(): number {
    return Math.max(Math.floor(this.head), 0);
  }

  add(state: State): void {
    this.states.push(state);

    if (this.states.length > MOST_STATES) {
      this.states.shift();
    }
  }

  advance(seconds: number): PlayedMoment<State> {
    const newest = this.lastState();
    const wanted = newest.step - DELAY_STEPS;
    const events: MatchEvent[] = [];

    this.head += seconds * STEPS_PER_SECOND;

    const gap = wanted - this.head;

    this.head += Math.abs(gap) > JUMP_STEPS ? gap : gap * approach(FIX_PER_SECOND, seconds);
    this.head = Math.min(this.head, newest.step);

    let before = this.firstState();
    let after = this.states[1] ?? before;

    while (this.states.length > 1 && after.step <= this.head) {
      events.push(...after.events);
      this.states.shift();
      before = after;
      after = this.states[1] ?? before;
    }

    const steps = after.step - before.step;
    const passed = Math.max(this.head - before.step, 0);
    const share = steps === 0 ? 1 : passed / steps;

    return { before, after, share, lag: steps * (1 - share), events };
  }

  private firstState(): State {
    return this.stateAt(0);
  }

  private lastState(): State {
    return this.stateAt(-1);
  }

  private stateAt(place: number): State {
    const state = this.states.at(place);

    if (state === undefined) {
      throw new Error("A playback always keeps at least one state.");
    }

    return state;
  }
}
