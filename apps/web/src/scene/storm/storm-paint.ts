import type { Burst } from "../effects/bursts";

/** Golden lightning, with a heart as red as a cashew. */
export const STORM = {
  white: "#fffdf0",
  cream: "#ffefa6",
  gold: "#ffcc2e",
  amber: "#f08c12",
  brown: "#5a2d08",
  red: "#e5322d",
  wine: "#8c1220",
} as const;

const GOLDEN = [STORM.white, STORM.cream, STORM.gold, STORM.amber] as const;
const EMBERS = [STORM.gold, STORM.amber, STORM.red] as const;

/** What flies from the blows of the runner of the storm. */
export const STORM_BURSTS = {
  sparks: { shape: "spark", tones: GOLDEN, count: 7, speed: 6, rise: 1, size: 0.16, seconds: 0.4 },
  glints: {
    shape: "glint",
    tones: GOLDEN,
    count: 9,
    speed: 5,
    rise: 1.1,
    size: 0.22,
    seconds: 0.6,
  },
  manySparks: {
    shape: "spark",
    tones: GOLDEN,
    count: 26,
    speed: 10,
    rise: 1.1,
    size: 0.22,
    seconds: 0.7,
  },
  redEmbers: {
    shape: "shard",
    tones: EMBERS,
    count: 16,
    speed: 7.5,
    rise: 1.2,
    size: 0.18,
    seconds: 0.8,
  },
} as const satisfies Record<string, Burst>;
