import {
  type JoinMessage,
  MAX_PAGE_MESSAGE,
  type PageMessage,
  readPageMessage,
} from "@nelcota/protocol";

import type { Players } from "./accounts/account-players";
import { log } from "./log";
import { createMessageLimit } from "./pace";
import type { Link, Room, Seat } from "./rooms/room";
import type { Rooms } from "./rooms/rooms";

/** A page sends one message per picture at most, and never more than one per step. */
const MESSAGE_LIMIT = { perSecond: 90, atOnce: 240 };

const JOIN_MILLISECONDS = 10_000;
const SILENCE_SECONDS = 16; // without an answer, not even to a ping
const MOST_WAITING_BYTES = 512 * 1024; // who receives so slowly has to connect again

/** The codes of the WebSocket protocol for each reason to close. */
const CLOSE = { done: 1000, leaving: 1001, notAllowed: 1008, error: 1011, tooMany: 1013 } as const;

interface Joined {
  readonly room: Room;
  readonly seat: Seat;
}

/** What the server knows about one connection. Who plays comes from here, never from a message. */
export interface Visitor {
  /** The id of the account, for the players to find. */
  readonly player: string;
  isAllowed: () => boolean;
  joinTimer: Timer | undefined;
  link: Link | undefined;
  joined: Joined | null;
}

type Socket = Bun.ServerWebSocket<Visitor>;

function createLink(socket: Socket): Link {
  return {
    send(message) {
      socket.send(JSON.stringify(message), true);
    },
    close() {
      socket.close(CLOSE.error);
    },
  };
}

/** Finds the room and the place that somebody asked for, or tells why there is none. */
function join(
  rooms: Rooms,
  link: Link,
  { room: code, ticket, place, hero }: JoinMessage,
  nickname: string,
): Joined | null {
  const room = code === null ? rooms.open() : rooms.find(code);

  if (room === null || room === undefined) {
    link.send({ kind: "refused", reason: code === null ? "serverFull" : "noRoom" });

    return null;
  }

  const seat =
    (ticket === null ? null : room.comeBack(ticket, link)) ??
    room.enter({ place, hero, nickname }, link);

  if (seat === null) {
    link.send({ kind: "refused", reason: "roomFull" });

    return null;
  }

  seat.nickname = nickname; // who comes back may have changed it while the connection was down

  return { room, seat };
}

export function createVisitor(player: string, readClock: () => number): Visitor {
  return {
    player,
    isAllowed: createMessageLimit(MESSAGE_LIMIT, readClock),
    joinTimer: undefined,
    link: undefined,
    joined: null,
  };
}

interface Parts {
  rooms: Rooms;
  players: Players;
  readClock: () => number;
}

/** Does what the page asked, or tells that it is not the moment for it. */
function obey(
  { rooms, players }: Parts,
  visitor: Visitor,
  link: Link,
  message: PageMessage,
): boolean {
  const { joined, player } = visitor;

  if (message.kind === "join") {
    const nickname = players.readName(player);

    if (joined !== null || nickname === null) {
      return false;
    }

    clearTimeout(visitor.joinTimer);
    visitor.joined = join(rooms, link, message, nickname);

    return true;
  }

  if (joined === null) {
    return false;
  }

  // The page says only that the name changed. What it is now comes from the account.
  if (message.kind === "rename") {
    joined.seat.nickname = players.readName(player) ?? joined.seat.nickname;

    return true;
  }

  // Who came back by another connection already left this one.
  if (joined.seat.link === link) {
    joined.room.receive(joined.seat, message);
  }

  return true;
}

function receive(parts: Parts, socket: Socket, text: string | Buffer): void {
  const visitor = socket.data;

  if (!visitor.isAllowed()) {
    socket.close(CLOSE.tooMany);

    return;
  }

  const message = typeof text === "string" ? readPageMessage(text) : null;
  const { link } = visitor;

  if (message === null || link === undefined || !obey(parts, visitor, link, message)) {
    log("message refused", { length: text.length });
    socket.close(CLOSE.notAllowed);

    return;
  }

  if (visitor.joined === null) {
    socket.close(CLOSE.done); // there was no room, and the page already knows
  }
}

function sayGoodbye({ data: { joinTimer, joined, link } }: Socket, code: number): void {
  clearTimeout(joinTimer);

  if (joined === null || joined.seat.link !== link) {
    return;
  }

  const { room, seat } = joined;

  seat.link = null;

  switch (code) {
    case CLOSE.done:
      room.leave(seat);
      break;
    case CLOSE.leaving:
      room.closePage(seat);
      break;
    default: // an accident, and the place waits for them
      break;
  }
}

/** What happens in each connection, for the server that opens them. */
export function handleConnections(parts: Parts): Bun.WebSocketHandler<Visitor> {
  return {
    data: createVisitor("", parts.readClock), // only tells the type of the visitors
    maxPayloadLength: MAX_PAGE_MESSAGE,
    idleTimeout: SILENCE_SECONDS,
    backpressureLimit: MOST_WAITING_BYTES,
    closeOnBackpressureLimit: true,
    perMessageDeflate: true,
    open(socket) {
      socket.data.link = createLink(socket);
      socket.data.joinTimer = setTimeout(() => {
        socket.close(CLOSE.notAllowed);
      }, JOIN_MILLISECONDS);
    },
    message(socket, text) {
      receive(parts, socket, text);
    },
    close: sayGoodbye,
    error(error, socket) {
      console.error(error);
      socket.close(CLOSE.error);
    },
  };
}
