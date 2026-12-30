import { MAX_PAGE_MESSAGE } from "@nelcota/protocol";

import { log } from "./log";
import { createMessageLimit } from "./pace";

/** A page sends one message per picture at most, and never more than one per step. */
const MESSAGE_LIMIT = { perSecond: 90, atOnce: 240 };

const SILENCE_SECONDS = 16; // without an answer, not even to a ping
const MOST_WAITING_BYTES = 512 * 1024; // who receives so slowly has to connect again

/** The codes of the WebSocket protocol for each reason to close. */
const CLOSE = { done: 1000, leaving: 1001, notAllowed: 1008, error: 1011, tooMany: 1013 } as const;

export type CloseReason = keyof typeof CLOSE;

/** How a connection ended: a goodbye, a page that closed or opened again, or an accident. */
export type Goodbye = "done" | "leaving" | "lost";

/** The way to the page of one connection. */
export interface SocketLink {
  send: (message: object) => void;
  close: (reason?: CloseReason) => void;
}

/** What one connection is for. Who it belongs to comes from the session, never from a message. */
export interface Visitor {
  open: (link: SocketLink) => void;
  /** Tells why the connection has to close, or null to go on. */
  hear: (text: string) => CloseReason | null;
  leave: (goodbye: Goodbye) => void;
}

/** What the server keeps with each connection. */
export interface SocketState {
  readonly visitor: Visitor;
  readonly isAllowed: () => boolean;
}

type Socket = Bun.ServerWebSocket<SocketState>;

export function createSocketState(visitor: Visitor, readClock: () => number): SocketState {
  return { visitor, isAllowed: createMessageLimit(MESSAGE_LIMIT, readClock) };
}

function createLink(socket: Socket): SocketLink {
  return {
    send(message) {
      socket.send(JSON.stringify(message), true);
    },
    close(reason = "error") {
      socket.close(CLOSE[reason]);
    },
  };
}

function receive(socket: Socket, text: string | Buffer): void {
  const { visitor, isAllowed } = socket.data;

  if (!isAllowed()) {
    socket.close(CLOSE.tooMany);

    return;
  }

  const reason = typeof text === "string" ? visitor.hear(text) : "notAllowed";

  if (reason === null) {
    return;
  }

  if (reason === "notAllowed") {
    log("message refused", { length: text.length });
  }

  socket.close(CLOSE[reason]);
}

function readGoodbye(code: number): Goodbye {
  switch (code) {
    case CLOSE.done:
      return "done";
    case CLOSE.leaving:
      return "leaving";
    default:
      return "lost";
  }
}

/** What is the same in every connection, for the server that opens them. */
export const SOCKETS: Bun.WebSocketHandler<SocketState> = {
  maxPayloadLength: MAX_PAGE_MESSAGE,
  idleTimeout: SILENCE_SECONDS,
  backpressureLimit: MOST_WAITING_BYTES,
  closeOnBackpressureLimit: true,
  perMessageDeflate: true,
  open(socket) {
    socket.data.visitor.open(createLink(socket));
  },
  message: receive,
  close(socket, code) {
    socket.data.visitor.leave(readGoodbye(code));
  },
  error(error, socket) {
    console.error(error);
    socket.close(CLOSE.error);
  },
};
