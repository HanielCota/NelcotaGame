import { Room } from "../apps/server/src/rooms/room";
import { OnlineMatch } from "../apps/web/src/app/match/online-match";
import type { ShownMatch } from "../apps/web/src/app/match/shown-match";
import {
  type Command,
  type HeroKind,
  PLACES,
  STEP_SECONDS,
  stepsIn,
} from "../packages/game/src/game";
import {
  type PageMessage,
  readPageMessage,
  readServerMessage,
} from "../packages/protocol/src/protocol";

/* The page and the server together, with a network that is slow and uneven but always the same. */

export type Delay = (message: number) => number;

export const FAST: Delay = () => 1;

/** Around 100 milliseconds in each way, sometimes much more. Nothing passes ahead of anything. */
export const UNEVEN: Delay = (message) => 5 + ((message * 7) % 5) + (message % 40 === 0 ? 8 : 0);

/** Delivers each message some steps later, in the order in which they were sent. */
class Wire {
  private readonly delay: Delay;
  private readonly queue: { step: number; deliver: () => void }[] = [];
  private sent = 0;
  private now = 0;

  constructor(delay: Delay) {
    this.delay = delay;
  }

  carry(deliver: () => void): void {
    const last = this.queue.at(-1)?.step ?? 0;

    this.sent += 1;
    this.queue.push({ step: Math.max(this.now + this.delay(this.sent), last), deliver });
  }

  advance(): void {
    this.now += 1;

    while ((this.queue[0]?.step ?? Infinity) <= this.now) {
      this.queue.shift()?.deliver();
    }
  }
}

/** A page that plays in a room, through a wire. */
export class RemotePage {
  match: OnlineMatch | null = null;
  readonly pictures: ShownMatch[] = [];
  private readonly wire: Wire;
  private readonly tell: (message: PageMessage) => void;
  private you = "";

  constructor(
    room: Room,
    delay: Delay,
    place: keyof typeof PLACES,
    hero: HeroKind = "swordswoman",
  ) {
    this.wire = new Wire(delay);

    const seat = room.enter(
      { place, hero, nickname: "Ana", player: "ana" },
      {
        send: (message) => {
          const text = JSON.stringify(message);

          this.wire.carry(() => {
            this.hear(text);
          });
        },
        close: () => undefined,
      },
    );

    if (seat === null) {
      throw new Error("The room is full.");
    }

    room.receive(seat, { kind: "start" }); // only the first one starts, and the others enter the match

    this.tell = (message) => {
      const received = readPageMessage(JSON.stringify(message));

      if (received === null || received.kind === "join" || received.kind === "rename") {
        throw new Error("The server would refuse this message.");
      }

      this.wire.carry(() => {
        room.receive(seat, received);
      });
    };
  }

  /** Receives what is due in this step. */
  listen(): void {
    this.wire.advance();
  }

  draw(command: Command, seconds = STEP_SECONDS): void {
    const picture = this.match?.advance(command, seconds);

    if (picture !== undefined) {
      this.pictures.push(picture);
    }
  }

  private hear(text: string): void {
    const message = readServerMessage(text);

    if (message?.kind === "welcome") {
      this.you = message.you;
    }

    if (message?.kind !== "state") {
      return;
    }

    if (this.match === null) {
      this.match = new OnlineMatch(message.state, { you: this.you, isShared: true }, this.tell);

      return;
    }

    this.match.receive(message.state);
  }
}

export function play(
  room: Room,
  pages: readonly { page: RemotePage; commandAt: (step: number) => Command }[],
  seconds: number,
): void {
  for (let step = 0; step < stepsIn(seconds); step += 1) {
    for (const { page, commandAt } of pages) {
      page.listen();
      page.draw(commandAt(step));
    }

    room.advance();
  }
}

/** How far a body may be from where it would be without a network, in meters, on each one. */
export const NETWORKS = [
  ["a fast network", FAST, 0.01],
  // A command that arrives too late turns the body a few steps after the hand did.
  ["a slow and uneven network", UNEVEN, 0.6],
] as const;
