import {
  AWAY_SECONDS,
  type JoinMessage,
  type MatchState,
  type PageMessage,
  readServerMessage,
  type Refusal,
  type WaitingRoom,
  type Welcome,
} from "@nelcota/protocol";

/**
 * After this many looks in a row without a word of the server, the connection is gone, even if nobody
 * said so. It counts looks and not time: a page that stops for a while, because the computer slept or
 * the video card was busy, looks only once when it wakes up, and then reads what was waiting.
 */
const SILENT_LOOKS = 4;
const LOOK_MS = 1000;

const FIRST_WAIT_MS = 400;
const LONGEST_WAIT_MS = 4000;
const LUCK_SHARE = 0.5; // so a whole room does not knock at the same moment

/** The server frees the place of who says goodbye, and keeps the one of who only lost the connection. */
const GOODBYE = 1000;
const LOST = 4000;

/** Why a connection is over for good. */
export type Ending = Refusal | "unreachable" | "lost";

/** What the page does when something changes. */
export interface ConnectionListener {
  /** The place in the room, for the first time or after coming back. */
  onWelcome: (welcome: Welcome) => void;
  /** Who is in the room, while the match did not start. */
  onWaiting: (room: WaitingRoom) => void;
  onState: (state: MatchState) => void;
  /** The connection fell, and it is already trying again. */
  onTrouble: () => void;
  /** Nothing else happens after this. */
  onEnd: (ending: Ending) => void;
}

export interface Connection {
  /** What is said while the connection is down is lost. */
  send: (message: PageMessage) => void;
  /** Leaves the room. */
  leave: () => void;
}

function waitBefore(attempt: number): number {
  const [luck = 0] = crypto.getRandomValues(new Uint8Array(1));
  const wait = Math.min(FIRST_WAIT_MS * 2 ** attempt, LONGEST_WAIT_MS);

  return wait * (1 + (luck / 255) * LUCK_SHARE);
}

/** The place of one person in a room, which survives a network that comes and goes. */
class RoomConnection implements Connection {
  private readonly address: string;
  private readonly listener: ConnectionListener;
  private join: JoinMessage;
  private socket: WebSocket | null = null;
  /** Takes away everything that listens to the socket of now. */
  private hold = new AbortController();
  private retry: Timer | undefined;
  private watch: Timer | undefined;
  private silentLooks = 0;
  private lostAt: number | null = null;
  private attempt = 0;

  constructor(address: string, join: JoinMessage, listener: ConnectionListener) {
    this.address = address;
    this.join = join;
    this.listener = listener;
    this.open();
  }

  send(message: PageMessage): void {
    if (message.kind === "rename") {
      this.join = { ...this.join, nickname: message.nickname }; // for when the connection comes back
    }

    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(message));
    }
  }

  leave(): void {
    clearTimeout(this.retry);
    this.drop(GOODBYE);
  }

  private open(): void {
    const socket = new WebSocket(this.address);
    const { signal } = this.hold;

    this.socket = socket;
    this.silentLooks = 0;
    this.watch = setInterval(() => {
      this.silentLooks += 1;

      if (this.silentLooks >= SILENT_LOOKS) {
        this.lose();
      }
    }, LOOK_MS);

    socket.addEventListener(
      "open",
      () => {
        this.send(this.join);
      },
      { signal },
    );
    socket.addEventListener(
      "message",
      ({ data: text }) => {
        this.hear(text);
      },
      { signal },
    );
    socket.addEventListener(
      "close",
      () => {
        this.lose();
      },
      { signal },
    );
  }

  private hear(text: unknown): void {
    const message = typeof text === "string" ? readServerMessage(text) : null;

    // One bad message is not worth a place in the room. If all of them are bad, it is a silence.
    if (message === null) {
      console.error("The server said something that this page does not understand.");

      return;
    }

    this.silentLooks = 0;

    switch (message.kind) {
      case "welcome":
        this.join = { ...this.join, room: message.room, ticket: message.ticket };
        this.lostAt = null;
        this.attempt = 0;
        this.listener.onWelcome(message);
        break;
      case "waiting":
        this.listener.onWaiting(message.room);
        break;
      case "state":
        this.listener.onState(message.state);
        break;
      case "refused":
        this.end(this.lostAt === null ? message.reason : "lost");
        break;
    }
  }

  /** Tries again for as long as the server keeps the place. Who never entered has none. */
  private lose(): void {
    this.drop(LOST);

    if (this.join.ticket === null) {
      this.end("unreachable");

      return;
    }

    if (this.lostAt === null) {
      this.lostAt = Date.now();
      this.listener.onTrouble();
    }

    if (Date.now() - this.lostAt > AWAY_SECONDS * 1000) {
      this.end("lost");

      return;
    }

    this.retry = setTimeout(() => {
      this.open();
    }, waitBefore(this.attempt));
    this.attempt += 1;
  }

  private end(ending: Ending): void {
    this.leave();
    this.listener.onEnd(ending);
  }

  private drop(code: typeof GOODBYE | typeof LOST): void {
    clearInterval(this.watch);
    this.hold.abort();
    this.hold = new AbortController();
    this.socket?.close(code);
    this.socket = null;
  }
}

/** Enters a room, or opens a new one when the message has no room. */
export function connectToRoom(
  address: string,
  newcomer: Pick<JoinMessage, "room" | "place" | "nickname">,
  listener: ConnectionListener,
): Connection {
  return new RoomConnection(address, { kind: "join", ...newcomer, ticket: null }, listener);
}
