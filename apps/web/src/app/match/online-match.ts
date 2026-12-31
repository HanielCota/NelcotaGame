import {
  type Blessing,
  type Command,
  type Foe,
  type MatchEvent,
  STEP_SECONDS,
  type Want,
} from "@nelcota/game";
import { type MatchState, MAX_COMMANDS, type PageMessage } from "@nelcota/protocol";

import { Guess } from "../../network/guess";
import { MOST_STATES, Playback } from "../../network/playback";
import { HeldAhead } from "./held-ahead";
import { foesOf, type OnlineMoment, openState } from "./online-moment";
import { type PlayedMatch, playerBetween, type ShownMatch, worldBetween } from "./shown-match";

type Send = (message: PageMessage) => void;

/** A match whose rules run in the server, from its first state on. */
export class OnlineMatch implements PlayedMatch {
  readonly isShared: boolean;
  private readonly send: Send;
  private readonly playback: Playback<OnlineMoment>;
  private readonly guess: Guess;
  private readonly held = new HeldAhead();
  /** What the server calls the person of this page. */
  private you: string;
  /** From the newest state, which is what the server uses too. The drawn ones are in the past. */
  private foes: Foe[];
  private waiting = 0;
  private wants: Want[] = [];
  /**
   * The ones of each state that came since the last picture. They are shown as soon as they arrive,
   * with the body that is not in the past. A hidden page draws no picture, so the old ones are dropped.
   */
  private ownEvents: (readonly MatchEvent[])[] = [];
  /** The friend that the server knows that this page follows. */
  private watched: string | null = null;

  constructor(
    first: MatchState,
    { you, isShared }: { you: string; isShared: boolean },
    send: Send,
  ) {
    const moment = openState(first, you);

    this.you = you;
    this.isShared = isShared;
    this.send = send;
    this.foes = foesOf(moment);
    this.playback = new Playback(moment);
    this.guess = new Guess(first);
  }

  /** The connection is a new one, and so is the count of the commands. */
  restart(you: string): void {
    this.you = you;
    this.watched = null;
    this.guess.restart();
  }

  receive(state: MatchState): void {
    const moment = openState(state, this.you);

    this.foes = foesOf(moment);
    this.playback.add(moment);
    this.guess.correct(state, this.foes);
    this.ownEvents.push(moment.ownEvents);

    if (this.ownEvents.length > MOST_STATES) {
      this.ownEvents.shift();
    }
  }

  bless(blessing: Blessing): void {
    this.send({ kind: "bless", blessing });
  }

  watch(friend: string | null): void {
    if (friend === this.watched) {
      return;
    }

    this.watched = friend;
    this.send({ kind: "watch", friend });
  }

  advance(command: Command, seconds: number): ShownMatch {
    this.waiting += seconds;
    this.wants.push(...command.wants.filter((want) => !this.wants.includes(want)));
    this.runSteps(command);

    const { guess, ownEvents } = this;
    const played = this.playback.advance(seconds);
    const share = this.waiting / STEP_SECONDS;
    const { before, after } = guess;
    const player = playerBetween({ before, after, share, lag: 1 - share });
    const slip = guess.settle(seconds);

    this.ownEvents = [];

    return this.held.follow(
      {
        ...worldBetween(played),
        player: { ...player, x: player.x + slip.x, z: player.z + slip.z },
        events: [...ownEvents.flat(), ...played.events],
      },
      seconds,
    );
  }

  /** Runs the steps that fit in the time, and tells the server what was asked in each one. */
  private runSteps(command: Command): void {
    const commands: Command[] = [];

    while (this.waiting >= STEP_SECONDS && !this.guess.isLost && commands.length < MAX_COMMANDS) {
      const asked = { ...command, wants: this.wants };

      this.wants = [];
      this.guess.step(asked, this.foes);
      commands.push(asked);
      this.waiting -= STEP_SECONDS;
    }

    this.waiting = Math.min(this.waiting, STEP_SECONDS); // the rest is not worth running later

    if (commands.length > 0) {
      this.send({ kind: "play", seen: this.playback.step, commands });
    }
  }
}
