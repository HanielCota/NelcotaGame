import type { Burst } from "../effects/bursts";
import { PAPER } from "./paper-look";

const SCRAPS = [PAPER.white, PAPER.cream, PAPER.shade, PAPER.white] as const;
const FIRE = [PAPER.light, PAPER.fire, PAPER.fire, PAPER.seal] as const;

/** What flies when paper hits somebody or blows up. */
export const PAPER_BURSTS = {
  fewScraps: {
    shape: "petal",
    tones: SCRAPS,
    count: 4,
    speed: 3.6,
    rise: 1,
    size: 0.22,
    seconds: 0.5,
  },
  scraps: {
    shape: "petal",
    tones: SCRAPS,
    count: 9,
    speed: 5.4,
    rise: 1.2,
    size: 0.28,
    seconds: 0.75,
  },
  manyScraps: {
    shape: "petal",
    tones: SCRAPS,
    count: 34,
    speed: 8.5,
    rise: 1.2,
    size: 0.34,
    seconds: 1.1,
  },
  fewFlames: {
    shape: "puff",
    tones: FIRE,
    count: 5,
    speed: 3,
    rise: 0.9,
    size: 0.2,
    seconds: 0.35,
  },
  flames: {
    shape: "puff",
    tones: FIRE,
    count: 9,
    speed: 4.6,
    rise: 0.9,
    size: 0.36,
    seconds: 0.45,
  },
  manyFlames: {
    shape: "puff",
    tones: FIRE,
    count: 26,
    speed: 9,
    rise: 0.7,
    size: 0.6,
    seconds: 0.6,
  },
} as const satisfies Record<string, Burst>;
