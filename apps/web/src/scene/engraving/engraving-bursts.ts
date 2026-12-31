import type { Burst } from "../effects/bursts";
import { ENGRAVING } from "./paper";

const SCRAPS = [ENGRAVING.paper, "#ffffff", ENGRAVING.turquoise, ENGRAVING.ink] as const;
const INK = [ENGRAVING.ink, ENGRAVING.blue, ENGRAVING.ink] as const;

/** What flies when paper is cut: scraps of the page and drops of ink. */
export const ENGRAVING_BURSTS = {
  scraps: {
    shape: "petal",
    tones: SCRAPS,
    count: 8,
    speed: 4.4,
    rise: 1.1,
    size: 0.26,
    seconds: 0.65,
  },
  manyScraps: {
    shape: "petal",
    tones: SCRAPS,
    count: 30,
    speed: 7.6,
    rise: 1.2,
    size: 0.32,
    seconds: 1,
  },
  inkDrops: {
    shape: "puff",
    tones: INK,
    count: 7,
    speed: 4,
    rise: 0.9,
    size: 0.09,
    seconds: 0.45,
  },
} as const satisfies Record<string, Burst>;
