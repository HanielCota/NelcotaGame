import type { Burst } from "../effects/bursts";

const FIRE = ["#fffdf2", "#ffc53d", "#ff7a1c"] as const;
const LEAVES = ["#ffeeb8", "#ffc53d", "#4fe05a", "#58a332"] as const;
const LAVA = ["#ffcf4a", "#ff6a14", "#9a2410"] as const;
const LAVA_ROCK = ["#170a07", "#3d231a", "#ff6a14"] as const;

/** What the moves of the bonfire mage throw around. */
export const BONFIRE_BURSTS = {
  bonfireFlames: {
    shape: "puff",
    tones: FIRE,
    count: 6,
    speed: 3.4,
    rise: 1.1,
    size: 0.13,
    seconds: 0.45,
  },
  bonfireEmbers: {
    shape: "glint",
    tones: FIRE,
    count: 5,
    speed: 2.6,
    rise: 1.7,
    size: 0.13,
    seconds: 0.65,
  },
  /** The leaves of her embroidery, when she covers somebody. */
  goldenLeaves: {
    shape: "petal",
    tones: LEAVES,
    count: 12,
    speed: 3.6,
    rise: 1.4,
    size: 0.19,
    seconds: 0.9,
  },
  lavaRocks: {
    shape: "shard",
    tones: LAVA_ROCK,
    count: 20,
    speed: 8.5,
    rise: 1.5,
    size: 0.26,
    seconds: 0.95,
  },
  lavaFlames: {
    shape: "puff",
    tones: LAVA,
    count: 30,
    speed: 8,
    rise: 0.8,
    size: 0.28,
    seconds: 0.65,
  },
  lavaDrops: {
    shape: "puff",
    tones: LAVA,
    count: 8,
    speed: 3.4,
    rise: 1.6,
    size: 0.13,
    seconds: 0.6,
  },
} as const satisfies Record<string, Burst>;
