import {
  AWAY_SECONDS,
  type JoinMessage,
  type MatchState,
  type PageMessage,
  readServerMessage,
  type Refusal,
  type Result,
  type ServerMessage,
  STATE_FORMAT,
  type TalkNews,
  type WaitingRoom,
  type Welcome,
} from "@nelcota/protocol";

import { Ping } from "./ping";
import { openSteadySocket, type SteadySocket } from "./steady-socket";

/**
 * After this many looks in a row without a word of the server, the connection is gone, even if nobody
 * said so. It counts looks and not time: a page that stops for a while, because the computer slept or
 * the video card was busy, looks only once when it wakes up, and then reads what was waiting.
 */
const SILENT_LOOKS = 4;
const LOOK_MS = 1000;

const LONGEST_WAIT_MS = 4000;

/** The server frees the place of who says goodbye, and keeps the one of who only lost the connection. */
const GOODBYE = 1000;
const NOT_ALLOWED = 1008;
const LOST = 4000;

/** Why a connection is over for good. */
export type Ending = Refusal | "unreachable" | "lost";

/** What the page does when something changes. */
export interface ConnectionListener {
  /** The place in the room, for the first time or after coming back. */
  onWelcome: (welcome: Welcome) => void;
  /** Who is in the room, while the match did not start. */
  /** The number is of the match that the room waits for. */
  onWaiting: (room: WaitingRoom, match: number) => void;
  onState: (state: MatchState) => void;
  /** The match was won, and this is what each one did. */
  onWon: (results: readonly Result[]) => void;
  /** How many coins this person has now. */
  onCoins: (coins: number) => void;
  /** Somebody of the room said something, or this page has to know what was said before. */
  onTalk: (news: TalkNews) => void;
  /** The connection fell, and it is already trying again. */
  onTrouble: () => void;
  /** Nothing else happens after this. */
  onEnd: (ending: Ending) => void;
}

export interface Connection {
  /** Measures only while the match asks for it. Null until a reply comes back. */
  readPing: () => number | null;
  /** What is said while the connection is down is lost, and then it answers false. */
  send: (message: PageMessage) => boolean;
  /** Leaves the room. */
  leave: () => void;
}

/** The place of one person in a room, which survives a network that comes and goes. */
class RoomConnection implements Connection {
  private readonly listener: ConnectionListener;
  private readonly socket: SteadySocket;
  /** Takes away everything that listens to the socket. */
  private readonly hold = new AbortController();
  private readonly watch: Timer;
  private join: JoinMessage;
  private silentLooks = 0;
  private lostAt: number | null = null;
  private readonly ping = new Ping((sequence) => {
    this.send({ kind: "ping", sequence });
  });

  constructor(address: string, join: JoinMessage, listener: ConnectionListener) {
    this.join = join;
    this.listener = listener;
    const endpoint = new URL(address);

    endpoint.searchParams.set("state", STATE_FORMAT);
    this.socket = openSteadySocket(endpoint.href, LONGEST_WAIT_MS);
    this.socket.binaryType = "arraybuffer";
    this.watch = setInterval(() => {
      this.look();
    }, LOOK_MS);
    this.listen();
  }

  readonly readPing = (): number | null => {
    if (this.socket.readyState !== WebSocket.OPEN || this.lostAt !== null) {
      return null;
    }

    return this.ping.read(performance.now());
  };

  send(message: PageMessage): boolean {
    if (this.socket.readyState !== WebSocket.OPEN) {
      return false;
    }

    this.socket.send(JSON.stringify(message));

    return true;
  }

  leave(): void {
    clearInterval(this.watch);
    this.hold.abort();
    this.socket.close(GOODBYE);
  }

  private look(): void {
    // Between two attempts there is nobody to listen to.
    if (this.socket.readyState > WebSocket.OPEN) {
      return;
    }

    this.silentLooks += 1;

    if (this.silentLooks >= SILENT_LOOKS) {
      this.socket.reconnect(LOST);
    }
  }

  private listen(): void {
    const { signal } = this.hold;

    this.socket.addEventListener(
      "open",
      () => {
        this.send(this.join);
      },
      { signal },
    );
    this.socket.addEventListener(
      "message",
      ({ data: text }) => {
        this.hear(text);
      },
      { signal },
    );
    this.socket.addEventListener(
      "close",
      ({ code }) => {
        if (code === NOT_ALLOWED) {
          this.end("lost");

          return;
        }

        this.lose();
      },
      { signal },
    );
  }

  private hear(text: unknown): void {
    const message = readServerMessage(text);

    // One bad message is not worth a place in the room. If all of them are bad, it is a silence.
    if (message === null) {
      console.error("The server said something that this page does not understand.");

      return;
    }

    // A pong alone does not mean that the room is still sending match states.
    if (message.kind === "pong") {
      this.ping.receive(message.sequence, performance.now());

      return;
    }

    this.silentLooks = 0;
    this.tell(message);
  }

  private tell(message: Exclude<ServerMessage, { kind: "pong" }>): void {
    switch (message.kind) {
      case "welcome":
        this.join = { ...this.join, room: message.room, ticket: message.ticket };
        this.lostAt = null;
        this.listener.onWelcome(message);
        break;
      case "waiting":
        this.listener.onWaiting(message.room, message.match);
        break;
      case "state":
        this.listener.onState(message.state);
        break;
      case "won":
        this.listener.onWon(message.results);
        break;
      case "coins":
        this.listener.onCoins(message.coins);
        break;
      case "refused":
        this.end(this.lostAt === null ? message.reason : "lost");
        break;
      default:
        this.listener.onTalk(message);
        break;
    }
  }

  /** The socket tries again, for as long as the server keeps the place. Who never entered has none. */
  private lose(): void {
    this.silentLooks = 0;
    this.ping.reset();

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
    }
  }

  private end(ending: Ending): void {
    this.leave();
    this.listener.onEnd(ending);
  }
}

/** Enters a room, or opens a new one when the message has no room. */
export function connectToRoom(
  address: string,
  newcomer: Pick<JoinMessage, "room" | "place" | "hero" | "isAlone">,
  listener: ConnectionListener,
): Connection {
  return new RoomConnection(address, { kind: "join", ...newcomer, ticket: null }, listener);
}
