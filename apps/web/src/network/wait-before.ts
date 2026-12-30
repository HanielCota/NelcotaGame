const FIRST_WAIT_MS = 400;
const LUCK_SHARE = 0.5; // so everybody who lost the server does not knock at the same moment

/** How long to wait before trying to connect again, longer after each attempt that failed. */
export function waitBefore(attempt: number, longestMs: number): number {
  const [luck = 0] = crypto.getRandomValues(new Uint8Array(1));
  const wait = Math.min(FIRST_WAIT_MS * 2 ** attempt, longestMs);

  return wait * (1 + (luck / 255) * LUCK_SHARE);
}
