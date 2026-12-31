import { CONTACTS_PATH, MATCH_PATH, MAX_PLAYERS, STATE_FORMAT } from "@nelcota/protocol";

import type { Players } from "./accounts/account-players";
import type { AccountRoutes } from "./accounts/account-routes";
import { createContactVisitor } from "./contacts/contact-visitor";
import { Contacts } from "./contacts/contacts";
import type { Friendships } from "./contacts/friendships";
import { findKnownPage, type PageAccess } from "./known-page";
import { createAttemptLimit, createPace } from "./pace";
import type { PageRoutes } from "./page";
import { Payments } from "./profiles/payments";
import type { ProfileRoutes } from "./profiles/profile-routes";
import type { Shop } from "./profiles/shop";
import type { Upgrades } from "./profiles/upgrades";
import type { Wallets } from "./profiles/wallets";
import { RoomVisitor } from "./rooms/room-visitor";
import { Rooms } from "./rooms/rooms";
import { createSocketState, SOCKETS, type SocketState, type Visitor } from "./sockets";

/**
 * Who plays alone also has a room. In a fight one person costs 0.035 ms per step and four cost
 * 0.06 ms, so all the rooms full take about a third of a fast core, and their messages a tenth more.
 */
const MOST_ROOMS = 100;
const MOST_IN_ROOMS = MOST_ROOMS * MAX_PLAYERS * 2; // a lost one stays for a while

/** Everybody who has the game open hears about their friends, also outside of a room. */
const MOST_CONNECTIONS = MOST_IN_ROOMS + 1000;

const PACE_MILLISECONDS = 8;

/** How long friends take to learn that somebody arrived or left. */
const NEWS_MILLISECONDS = 500;

/** How long a prize waits to be written, together with the others. */
const PAY_MILLISECONDS = 250;

/** The biggest request is the form of a new account. The messages of a match have their own limit. */
const MOST_REQUEST_BYTES = 16 * 1024;

export interface GameServer {
  readonly url: URL;
  stop: () => Promise<void>;
}

interface ServerOptions {
  hostname: string;
  port: number;
  /** While the game is developed, another server gives the page. */
  page?: PageRoutes;
  access?: PageAccess;
  accounts?: AccountRoutes;
  profiles?: ProfileRoutes;
  players: Players;
  friendships: Friendships;
  wallets: Wallets;
  upgrades: Upgrades;
  shop: Shop;
  /** In milliseconds. A test may bring one that runs faster. */
  readClock?: () => number;
}

type Upgrader = Pick<Bun.Server<SocketState>, "upgrade" | "pendingWebSockets">;

/** Gives the way to open one kind of connection, only for who is signed in and in a page of the game. */
function createDoor(
  players: Players,
  access: PageAccess,
  readClock: () => number,
  createVisitor: (player: string) => Visitor,
): (request: Request, listener: Upgrader) => Promise<Response | undefined> {
  const mayConnect = createAttemptLimit({ most: 60, milliseconds: 60_000 }, readClock);

  return async (request, listener) => {
    // A browser lets any site open a WebSocket.
    if (findKnownPage(request, access) === null) {
      return new Response("This page may not play here.", { status: 403 });
    }

    if (listener.pendingWebSockets >= MOST_CONNECTIONS) {
      return new Response("The server is full.", { status: 503 });
    }

    const admission = await players.find(request);

    if (admission === null) {
      return new Response("Only for who is signed in.", { status: 401 });
    }

    if (listener.pendingWebSockets >= MOST_CONNECTIONS || !mayConnect(admission.player)) {
      return new Response("Too many connections.", { status: 429 });
    }

    const url = new URL(request.url);
    const packed = url.pathname === MATCH_PATH && url.searchParams.get("state") === STATE_FORMAT;
    const state = createSocketState(
      createVisitor(admission.player),
      readClock,
      admission.isActive,
      packed,
    );

    return listener.upgrade(request, { data: state })
      ? undefined
      : new Response("Only for WebSocket.", { status: 426 });
  };
}

/** The matches go on, even when something about the friends fails. */
function tellNews(contacts: Contacts): void {
  try {
    contacts.advance();
  } catch (error) {
    console.error(error);
  }
}

/** What fails stays owed for the next time, and the matches go on. */
function payPrizes(rooms: Rooms): void {
  try {
    rooms.pay();
  } catch (error) {
    console.error(error);
  }
}

/** A single shutdown even when two signals arrive together. */
function closeOnce(
  server: Bun.Server<SocketState>,
  payments: Payments,
  timers: Timer[],
): GameServer["stop"] {
  let stopping: Promise<void> | undefined;

  async function finish(): Promise<void> {
    timers.forEach((timer) => clearInterval(timer));

    try {
      await server.stop(true);
    } finally {
      await payments.finish();
    }
  }

  return () => {
    stopping ??= finish();

    return stopping;
  };
}

/** Runs the rooms and talks to their pages, until it is stopped. */
export function startServer({
  hostname,
  port,
  page = {},
  access = { developmentPort: "4180" },
  accounts = {},
  profiles = {},
  players,
  friendships,
  wallets,
  upgrades,
  shop,
  readClock = () => performance.now(),
}: ServerOptions): GameServer {
  const payments = new Payments(wallets);
  const rooms = new Rooms(MOST_ROOMS, { payments, upgrades, shop });
  const contacts = new Contacts({ friendships, findRooms: () => rooms.findByPlayer(), readClock });
  const readDue = createPace(readClock);
  const server = Bun.serve({
    hostname,
    port,
    maxRequestBodySize: MOST_REQUEST_BYTES,
    routes: {
      ...page,
      ...accounts,
      ...profiles,
      "/health": () => Response.json({ rooms: rooms.count }),
      [MATCH_PATH]: createDoor(
        players,
        access,
        readClock,
        (player) => new RoomVisitor({ rooms, players, wallets }, player),
      ),
      [CONTACTS_PATH]: createDoor(players, access, readClock, (player) =>
        createContactVisitor({ contacts, players }, player),
      ),
    },
    websocket: SOCKETS,
  });
  const loop = setInterval(() => {
    for (let due = readDue(); due > 0; due -= 1) {
      rooms.advance();
    }
  }, PACE_MILLISECONDS);
  const news = setInterval(tellNews, NEWS_MILLISECONDS, contacts);
  const payday = setInterval(payPrizes, PAY_MILLISECONDS, rooms);

  return {
    url: server.url,
    stop: closeOnce(server, payments, [loop, news, payday]),
  };
}
