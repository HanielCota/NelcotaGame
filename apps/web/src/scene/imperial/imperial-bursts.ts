import type { Burst } from "../effects/bursts";
import { BLOSSOM } from "./imperial-paint";

const GOLDEN = ["#fffef4", "#fff0b4", "#ffcb33", "#f29a16"] as const;
const PINK = [BLOSSOM.pale, BLOSSOM.pink, BLOSSOM.pink, BLOSSOM.rose] as const;

/** What flies from the blades of the swordsman of the leaves. */
export const IMPERIAL_BURSTS = {
  bladePetals: {
    shape: "blossom",
    tones: PINK,
    count: 6,
    speed: 3.8,
    rise: 0.8,
    size: 0.26,
    seconds: 0.7,
  },
  manyBladePetals: {
    shape: "blossom",
    tones: PINK,
    count: 32,
    speed: 7.5,
    rise: 1,
    size: 0.32,
    seconds: 1.1,
  },
  goldenSparks: {
    shape: "glint",
    tones: GOLDEN,
    count: 12,
    speed: 4.6,
    rise: 1.2,
    size: 0.24,
    seconds: 0.7,
  },
} as const satisfies Record<string, Burst>;
