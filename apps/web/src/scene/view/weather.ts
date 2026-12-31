import { type BossPart, landOf, nextPhase, type Phase } from "@nelcota/game";

import { type Season, SEASONS } from "../drawing/season";
import type { ShownFinale } from "../shown-fight";

/** Where the match is, for the scenery and its light. */
export interface Setting {
  readonly phase: Phase;
  /** Since the last boss of the phase fell and everybody rests. Null before that. */
  readonly restSeconds: number | null;
  readonly finale: ShownFinale | null;
  /** The part of the last fight. */
  readonly part: BossPart;
}

export interface Weather {
  readonly season: Season;
  /** How much of what is missing changes in a second. */
  readonly pace: number;
}

/** The chestnut shines first, and only then the day passes. */
const DAY_PASSES_AT = 2.4;
const DAY_PACE = 0.85;

/** The eyes open in the dark, and the light comes back with his arms. */
export const LIGHT_IS_BACK_AT = 4.3;

const HEART = SEASONS[6];

const DARK: Season = {
  ...HEART,
  sunStrength: 0.03,
  skyStrength: 0.05,
  horizon: "#020102",
};

/** The colors of the three kings that he learned from. */
const PARTS: Readonly<Record<BossPart, Season>> = {
  1: {
    ...HEART,
    sun: "#ffd27a",
    sunStrength: 2.1,
    sky: "#d8a866",
    earth: "#6a4520",
    skyStrength: 1.15,
    horizon: "#1c0f08",
  },
  2: {
    ...HEART,
    sun: "#c2f59a",
    sunStrength: 1.9,
    sky: "#74c795",
    earth: "#2f5a3a",
    skyStrength: 1.2,
    horizon: "#06170f",
  },
  3: {
    ...HEART,
    sun: "#ff9468",
    sunStrength: 2.2,
    sky: "#cf5a50",
    earth: "#6a2018",
    skyStrength: 1.15,
    horizon: "#220807",
  },
};

/** The sun gets in where nobody had ever seen it. */
const DAWN: Season = {
  ...HEART,
  sun: "#fff0cf",
  sunStrength: 2.6,
  sky: "#ffeccb",
  earth: "#b09058",
  skyStrength: 1.55,
  horizon: "#5a3d22",
  fallingLeaves: 1,
};

function weatherOfHeart({ stage, seconds }: ShownFinale, part: BossPart): Weather {
  switch (stage) {
    case "altar":
      return { season: HEART, pace: 1.5 };
    case "waking":
      return seconds < LIGHT_IS_BACK_AT
        ? { season: DARK, pace: 5 }
        : { season: PARTS[1], pace: 2.6 };
    case "fight":
      return { season: PARTS[part], pace: 1.6 };
    case "seed":
      return { season: HEART, pace: 1.2 };
    case "bloom":
      return { season: DAWN, pace: 0.9 };
  }
}

/** The light of this moment. Between two phases of the same map, the day passes in front of everybody. */
export function weatherOf({ phase, restSeconds, finale, part }: Setting): Weather {
  if (finale !== null) {
    return weatherOfHeart(finale, part);
  }

  const next = nextPhase(phase);
  const isDayPassing =
    next !== null &&
    landOf(next) === landOf(phase) &&
    restSeconds !== null &&
    restSeconds >= DAY_PASSES_AT;

  return { season: SEASONS[isDayPassing ? next : phase], pace: DAY_PACE };
}
