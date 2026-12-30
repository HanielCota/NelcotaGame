import { STEP_SECONDS } from "@nelcota/game";

/** After a pause of the machine the matches continue, instead of running to catch up. */
const MOST_STEPS_AT_ONCE = 12;

/** Tells how many steps are due each time that it is asked, from a clock in milliseconds. */
export function createPace(readClock: () => number): () => number {
  let last = readClock();
  let waiting = 0;

  return () => {
    const now = readClock();

    waiting += (now - last) / 1000 / STEP_SECONDS;
    last = now;

    const due = Math.floor(waiting);

    waiting -= due;

    return Math.min(due, MOST_STEPS_AT_ONCE);
  };
}

/** Lets this many messages go per second, with room for the ones that a slow network brings together. */
export function createMessageLimit(
  { perSecond, atOnce }: { perSecond: number; atOnce: number },
  readClock: () => number,
): () => boolean {
  let last = readClock();
  let left = atOnce;

  return () => {
    const now = readClock();

    left = Math.min(left + ((now - last) / 1000) * perSecond, atOnce);
    last = now;

    if (left < 1) {
      return false;
    }

    left -= 1;

    return true;
  };
}

/**
 * Lets each person try this many times in each stretch of time. The count is by person and not by
 * connection, so opening another one gives no new attempts.
 */
export function createAttemptLimit(
  { most, milliseconds }: { most: number; milliseconds: number },
  readClock: () => number,
): (who: string) => boolean {
  const attempts = new Map<string, number>();
  let start = readClock();

  return (who) => {
    const now = readClock();

    // Everybody starts again together, so nobody is remembered for longer than that.
    if (now - start >= milliseconds) {
      attempts.clear();
      start = now;
    }

    const made = attempts.get(who) ?? 0;

    if (made >= most) {
      return false;
    }

    attempts.set(who, made + 1);

    return true;
  };
}
