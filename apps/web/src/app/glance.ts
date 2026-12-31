import {
  altarOf,
  type GroundPoint,
  landOf,
  metersBetween,
  RITUAL,
  smoothstep,
} from "@nelcota/game";

import type { ShownMatch } from "./match/shown-match";

/** Who is farther than this from the altar goes on with their own fight. */
const CLOSE_METERS = 14;

/** How much of the way to the great tree the eyes go. The hero stays in the picture. */
const MOST = 0.56;
const MOST_METERS = 8;

const GOES = { from: 0.3, to: 1.3 };
const RETURNS = { from: RITUAL.wakingSeconds + 0.8, to: RITUAL.wakingSeconds + 1.7 };

export interface Glance {
  readonly eyes: GroundPoint;
  /** From 0 to 1. The camera goes away too, or the leaves would be out of the picture. */
  readonly widening: number;
}

/** While the last boss wakes up, the eyes of who called it go up to the great tree, and come back. */
export function glanceAt(
  eyes: GroundPoint,
  { phase, rite }: { phase: ShownMatch["phase"]; rite: Pick<ShownMatch["rite"], "wakingSeconds"> },
): Glance {
  const { wakingSeconds } = rite;

  if (wakingSeconds === null || metersBetween(eyes, altarOf(phase)) > CLOSE_METERS) {
    return { eyes, widening: 0 };
  }

  const { lastPerch } = landOf(phase);
  const reach = Math.min(MOST, MOST_METERS / Math.max(metersBetween(eyes, lastPerch), 1));
  const share =
    smoothstep(wakingSeconds, GOES.from, GOES.to) *
    (1 - smoothstep(wakingSeconds, RETURNS.from, RETURNS.to));

  return {
    eyes: {
      x: eyes.x + (lastPerch.x - eyes.x) * share * reach,
      z: eyes.z + (lastPerch.z - eyes.z) * share * reach,
    },
    widening: share,
  };
}
