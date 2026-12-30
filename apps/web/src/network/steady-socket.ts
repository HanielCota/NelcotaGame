import ReconnectingWebSocket from "partysocket/ws";

const FIRST_WAIT_MS = 400;
const LUCK_SHARE = 0.5; // so everybody who lost the server does not knock at the same moment

/** Longer than a page may stop to prepare the scene, which is not the fault of the network. */
const OPENING_MS = 15_000;

/** A connection that opens again by itself, waiting longer after each attempt that failed. */
export type SteadySocket = ReconnectingWebSocket;

export function openSteadySocket(address: string, longestWaitMs: number): SteadySocket {
  const [luck = 0] = crypto.getRandomValues(new Uint8Array(1));
  const spread = 1 + (luck / 255) * LUCK_SHARE;

  return new ReconnectingWebSocket(address, undefined, {
    minReconnectionDelay: FIRST_WAIT_MS * spread,
    maxReconnectionDelay: longestWaitMs * spread,
    reconnectionDelayGrowFactor: 2,
    connectionTimeout: OPENING_MS,
    maxEnqueuedMessages: 0, // what was said to a lost connection is too old for the next one
  });
}
