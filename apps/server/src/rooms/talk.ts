import { MAX_TALK_LINES, type TalkLine } from "@nelcota/protocol";

import { createMessageLimit } from "../pace";
import type { Link, Seat } from "./seats/seat";

/** A few lines in a row, and then one each two seconds. */
const SPEECH_LIMIT = { perSecond: 0.5, atOnce: 5 };

/**
 * The chat of a room, before and during the match. It lives only in the memory: the room ends, and
 * what was said ends with it. Nothing of it goes to the log.
 */
export class Talk {
  private readonly seats: ReadonlyMap<string, Seat>;
  private readonly readClock: () => number;
  private readonly lines: TalkLine[] = [];
  /** By account, so entering again gives no new lines. */
  private readonly limits = new Map<string, () => boolean>();

  constructor(seats: ReadonlyMap<string, Seat>, readClock: () => number) {
    this.seats = seats;
    this.readClock = readClock;
  }

  /** Tells it to everybody, also to who said it: their page shows only what was heard. */
  say({ id, player, nickname, link }: Seat, text: string): void {
    if (!this.findLimit(player)()) {
      link?.send({ kind: "hushed" });

      return;
    }

    const line = { who: id, nickname, text };

    this.lines.push(line);

    if (this.lines.length > MAX_TALK_LINES) {
      this.lines.shift();
    }

    for (const seat of this.seats.values()) {
      seat.link?.send({ kind: "said", line });
    }
  }

  /** What was said until now, for a page that knows nothing yet. */
  recall(link: Link): void {
    link.send({ kind: "talk", lines: this.lines });
  }

  private findLimit(player: string): () => boolean {
    const limit = this.limits.get(player) ?? createMessageLimit(SPEECH_LIMIT, this.readClock);

    this.limits.set(player, limit);

    return limit;
  }
}
