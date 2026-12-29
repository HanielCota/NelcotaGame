import { MATCH_PATH, MAX_PLAYERS } from "@nelcota/protocol";

import { createVisitor, handleConnections } from "./connections";
import { createPace } from "./pace";
import type { PageRoutes } from "./page";
import { Rooms } from "./rooms/rooms";

/** Four people in a match cost 0.07 ms per step, so all the rooms together leave most of a core free. */
const MOST_ROOMS = 50;
const MOST_CONNECTIONS = MOST_ROOMS * MAX_PLAYERS * 2; // a lost one stays for a while

const PACE_MILLISECONDS = 8;

export interface GameServer {
  readonly url: URL;
  stop: () => Promise<void>;
}

function hostnameOf(address: string | null): string | null {
  return address === null ? null : (URL.parse(address)?.hostname ?? null);
}

/** Only pages of this same address may play: a browser lets any site open a WebSocket. */
function isKnownPage(request: Request): boolean {
  const page = hostnameOf(request.headers.get("origin"));

  return page !== null && page === hostnameOf(request.url);
}

interface ServerOptions {
  hostname: string;
  port: number;
  /** While the game is developed, another server gives the page. */
  page?: PageRoutes;
}

/** Runs the rooms and talks to their pages, until it is stopped. */
export function startServer({ hostname, port, page = {} }: ServerOptions): GameServer {
  const rooms = new Rooms(MOST_ROOMS);
  const readClock = (): number => performance.now();
  const readDue = createPace(readClock);
  const server = Bun.serve({
    hostname,
    port,
    routes: {
      ...page,
      "/health": () => Response.json({ rooms: rooms.count }),
      [MATCH_PATH]: (request, listener) => {
        if (!isKnownPage(request)) {
          return new Response("This page may not play here.", { status: 403 });
        }

        if (listener.pendingWebSockets >= MOST_CONNECTIONS) {
          return new Response("The server is full.", { status: 503 });
        }

        return listener.upgrade(request, { data: createVisitor(readClock) })
          ? undefined
          : new Response("Only for WebSocket.", { status: 426 });
      },
    },
    websocket: handleConnections(rooms, readClock),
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
