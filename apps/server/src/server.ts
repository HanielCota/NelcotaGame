import { MATCH_PATH, MAX_PLAYERS } from "@nelcota/protocol";

import type { Players } from "./accounts/account-players";
import type { AccountRoutes } from "./accounts/account-routes";
import { createVisitor, handleConnections } from "./connections";
import { findKnownPage } from "./known-page";
import { createPace } from "./pace";
import type { PageRoutes } from "./page";
import { Rooms } from "./rooms/rooms";

/** Four people in a match cost 0.07 ms per step, so all the rooms together leave most of a core free. */
const MOST_ROOMS = 50;
const MOST_CONNECTIONS = MOST_ROOMS * MAX_PLAYERS * 2; // a lost one stays for a while

const PACE_MILLISECONDS = 8;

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
  accounts?: AccountRoutes;
  players: Players;
}

/** Runs the rooms and talks to their pages, until it is stopped. */
export function startServer({
  hostname,
  port,
  page = {},
  accounts = {},
  players,
}: ServerOptions): GameServer {
  const rooms = new Rooms(MOST_ROOMS);
  const readClock = (): number => performance.now();
  const readDue = createPace(readClock);
  const server = Bun.serve({
    hostname,
    port,
    maxRequestBodySize: MOST_REQUEST_BYTES,
    routes: {
      ...page,
      ...accounts,
      "/health": () => Response.json({ rooms: rooms.count }),
      [MATCH_PATH]: async (request, listener) => {
        // A browser lets any site open a WebSocket.
        if (findKnownPage(request) === null) {
          return new Response("This page may not play here.", { status: 403 });
        }

        if (listener.pendingWebSockets >= MOST_CONNECTIONS) {
          return new Response("The server is full.", { status: 503 });
        }

        const player = await players.find(request);

        if (player === null) {
          return new Response("Only for who is signed in.", { status: 401 });
        }

        return listener.upgrade(request, { data: createVisitor(player, readClock) })
          ? undefined
          : new Response("Only for WebSocket.", { status: 426 });
      },
    },
    websocket: handleConnections({ rooms, players, readClock }),
  });
  const loop = setInterval(() => {
    for (let due = readDue(); due > 0; due -= 1) {
      rooms.advance();
    }
  }, PACE_MILLISECONDS);

  return {
    url: server.url,
    async stop() {
      clearInterval(loop);
      await server.stop(true);
    },
  };
}
