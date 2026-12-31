import { smoothstep, TOTAL_ECLIPSE } from "@nelcota/game";

const { growsAt, firesAt, implodesAt, seconds: endsAt, secondsPerPulse } = TOTAL_ECLIPSE;

/** The light runs to its end and comes back this fast. */
const LEAVES_SECONDS = 0.1;
const RETURNS_SECONDS = 0.16;

const LANE_SECONDS = 0.25;
const STONES_SECONDS = 0.3;

/** How everything of the ultimate is at one moment. The shares go from 0 to 1. */
export interface EclipseMoment {
  readonly seconds: number;
  /** The mark on the ground. */
  readonly lane: number;
  /** The black sun in front of the hand. */
  readonly grown: number;
  /** How far the light got on its way. */
  readonly beam: number;
  /** Jumps to 1 when each blow leaves, and falls. */
  readonly pulse: number;
  /** How high the little stones are. */
  readonly stones: number;
  /** Everything closes, from the farthest ring to the hand. */
  readonly closed: number;
}

export function momentAt(seconds: number): EclipseMoment {
  const fired = seconds - firesAt;
  const isOut = fired >= 0 && seconds < implodesAt;
  const back = smoothstep(seconds, implodesAt, implodesAt + RETURNS_SECONDS);

  return {
    seconds,
    lane: smoothstep(seconds, 0.05, 0.05 + LANE_SECONDS) * (1 - back),
    grown:
      smoothstep(seconds, growsAt, firesAt - 0.05) *
      (1 - smoothstep(seconds, endsAt - 0.08, endsAt)),
    beam: Math.min(Math.max(fired / LEAVES_SECONDS, 0), 1) * (1 - back),
    pulse: isOut ? Math.exp((-7 * (fired % secondsPerPulse)) / secondsPerPulse) : 0,
    stones:
      smoothstep(seconds, 0.12, 0.12 + STONES_SECONDS) *
      (1 - smoothstep(seconds, implodesAt, endsAt)),
    closed: smoothstep(seconds, implodesAt, endsAt - 0.04),
  };
}
