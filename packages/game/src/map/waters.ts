import { smoothstep } from "../geometry/blend";
import { directionAlong, distanceToLine, traceLine } from "../geometry/line";
import {
  disc,
  type GroundArea,
  type GroundLine,
  type GroundPoint,
  pointsOf,
} from "../geometry/shapes";

/** Round pools that touch each other make the uneven shore of the lagoon. */
export const LAGOON: GroundArea[] = [
  disc(-31, 6, 7.4),
  disc(-25.5, 3, 5),
  disc(-28.4, 12, 4.8),
  disc(-37.6, 11.6, 5),
  disc(-41, 15.2, 3.2),
  disc(-34.4, -2.6, 3.8),
  disc(-37.2, -6.6, 2.5),
  disc(-37.9, 3.2, 2.1), // under the wheel of the mill
];

/** Shallow water on the mud. Everybody can walk through it. */
export const PUDDLES: GroundArea[] = [
  disc(-19.2, -21, 2.7),
  disc(-21.6, -23.8, 2),
  disc(-28.8, -17.8, 2.9),
  disc(-26.2, -14.9, 1.7),
  disc(-30.8, -21.4, 1.8),
  disc(-24.2, -19.4, 2.5),
  disc(-17, -18, 1.3),
];

/** It is born in the rocks, passes under the bridge, feeds the marsh and then the lagoon. */
export const BROOKS: GroundLine[] = [
  {
    halfWidth: 1.35,
    points: pointsOf([
      [14.6, -25.4],
      [11.6, -20],
      [6.5, -16.4],
      [2.4, -15.4],
      [-4, -15.8],
      [-10.5, -18.6],
      [-19.2, -21],
    ]),
  },
  {
    halfWidth: 1.1,
    points: pointsOf([
      [-28.8, -17.8],
      [-33.4, -13.4],
      [-37.2, -6.6],
    ]),
  },
];

/** Where a brook without a bridge is shallow, so everybody can cross it on foot. */
export const FORDS: GroundLine[] = [
  {
    halfWidth: 1.4,
    points: pointsOf([
      [-28.8, -17.8],
      [-33.4, -13.4],
      [-35, -10.8],
    ]),
  },
];

/** A floor of planks from one point to the other. */
export interface Deck {
  from: GroundPoint;
  to: GroundPoint;
  halfWidth: number;
  height: number;
}

export const PIER: Deck = {
  from: { x: -20.6, z: 6.6 },
  to: { x: -28, z: 6.6 },
  halfWidth: 1.2,
  height: 0.26,
};

/** Where the trail of the marsh goes under water. */
export const BOARDWALK: Deck = {
  from: { x: -22.3, z: -16.7 },
  to: { x: -25.9, z: -21.8 },
  halfWidth: 0.95,
  height: 0.12,
};

/** The water of a brook still runs this far after it enters a lagoon or a puddle. */
const CALM_METERS = 1.6;

const tracedBrooks = BROOKS.map(traceLine);

/** Where the water runs to in one point: 1 long in the middle of a brook, and 0 in still water. */
export function currentAt(x: number, z: number): GroundPoint {
  const current = { x: 0, z: 0 };

  for (const brook of tracedBrooks) {
    const strength = 1 - smoothstep(distanceToLine(brook, x, z), -0.3, CALM_METERS);

    if (strength > 0) {
      const direction = directionAlong(brook, x, z);

      current.x += direction.x * strength;
      current.z += direction.z * strength;
    }
  }

  return current;
}
