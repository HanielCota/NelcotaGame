import { distanceToArea, type GroundPoint, lengthOf } from "../../geometry/shapes";
import type { Phase } from "../../phase";
import { BACKLANDS } from "./backlands";
import { BEACH } from "./beach";
import { HEART } from "./heart/heart";
import { type Land, type LandName, landNameAt } from "./land";
import { MEADOW } from "./meadow";

export const LANDS: Readonly<Record<LandName, Land>> = {
  meadow: MEADOW,
  beach: BEACH,
  backlands: BACKLANDS,
  heart: HEART,
};

/** Where each phase happens. */
const LAND_OF_PHASE: Readonly<Record<Phase, Land>> = {
  1: MEADOW,
  2: MEADOW,
  3: MEADOW,
  4: BEACH,
  5: BACKLANDS,
  6: HEART,
};

export function landOf(phase: Phase): Land {
  return LAND_OF_PHASE[phase];
}

export function landAt({ x }: GroundPoint): Land {
  return LANDS[landNameAt(x)];
}

/** Meters from the middle of the land where the point is. */
export function metersFromMiddle(point: GroundPoint): number {
  const { middle } = landAt(point);

  return lengthOf(point.x - middle.x, point.z - middle.z);
}

/** If the point is where everybody rests and no enemy comes. */
export function isHome(point: GroundPoint): boolean {
  const { home } = landAt(point);

  return home !== null && distanceToArea(home, point.x, point.z) <= 0;
}
