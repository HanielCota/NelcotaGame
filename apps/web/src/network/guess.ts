import {
  approach,
  type Body,
  type Command,
  type Dummy,
  type Enemy,
  guessStep,
  type Player,
  rememberWants,
} from "@nelcota/game";
import type { MatchState } from "@nelcota/protocol";

/** Without an answer for this many steps, the server is not there, and guessing only gets worse. */
const MOST_PENDING = 60;

/** How fast a wrong guess slides to where the body really is. */
const FIX_PER_SECOND = 10;

/** Farther than this it is a new phase, or a fall that ended at the ranch, and not a wrong guess. */
const TRIP_METERS = 3;

type Foes = readonly (Dummy | Enemy)[];

type Answer = Pick<MatchState, "player" | "presses" | "done" | "early">;

/**
 * The person of this page, a little ahead of the server: each command is done here at once. When the
 * server answers, everything it did not see yet is done again over its answer.
 */
export class Guess {
  /** The last two steps, for who draws something between them. */
  before: Player;
  after: Player;
  private presses: Body["presses"];
  private pending: Command[] = [];
  private done: number;
  /** From where the body is to where it is drawn. */
  private slip = { x: 0, z: 0 };

  constructor({ player, presses, done }: Answer) {
    this.before = player;
    this.after = player;
    this.presses = new Map(presses);
    this.done = done;
  }

  get isLost(): boolean {
    return this.pending.length >= MOST_PENDING;
  }

  step(command: Command, foes: Foes): void {
    this.pending.push(command);
    this.repeat(command, foes);
  }

  /** A new connection counts the commands from the start. */
  restart(): void {
    this.pending = [];
    this.done = 0;
  }

  correct({ player, presses, done, early }: Answer, foes: Foes): void {
    const drawn = this.after;

    this.pending.splice(0, done - this.done);
    this.done = done;
    this.before = player;
    this.after = player;
    this.presses = new Map(presses);

    for (const [index, command] of this.pending.entries()) {
      if (index >= early) {
        this.repeat(command, foes);
        continue;
      }

      // The server already gave this step without waiting for its command.
      this.presses = rememberWants(this.presses, command.wants);
    }

    this.slip.x += drawn.x - this.after.x;
    this.slip.z += drawn.z - this.after.z;

    if (Math.hypot(this.slip.x, this.slip.z) > TRIP_METERS) {
      this.slip = { x: 0, z: 0 };
      this.before = this.after;
    }
  }

  /** What is left of the wrong guesses, after some more time. */
  settle(seconds: number): { x: number; z: number } {
    const left = 1 - approach(FIX_PER_SECOND, seconds);

    this.slip.x *= left;
    this.slip.z *= left;

    return this.slip;
  }

  private repeat(command: Command, foes: Foes): void {
    const { player, presses } = guessStep(
      { player: this.after, presses: this.presses },
      command,
      foes,
    );

    this.before = this.after;
    this.after = player;
    this.presses = presses;
  }
}
