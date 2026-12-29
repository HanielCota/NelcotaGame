import { BANDSTAND, type GroundPoint } from "@nelcota/game";
import { MathUtils } from "three";

import type { Portrait } from "./camera";

/** Where each one stands, from the middle of the bandstand. The first ones are in the middle. */
const ROW = [
  { x: -1, z: 4.8 },
  { x: 1, z: 4.8 },
  { x: -3, z: 4.4 },
  { x: 3, z: 4.4 },
] as const;

/** Two and two for a narrow window, far enough apart that nobody covers who is behind. */
const SQUARE = [
  { x: -1.05, z: 7 },
  { x: 1.05, z: 7 },
  { x: -1.05, z: 4 },
  { x: 1.05, z: 4 },
] as const;

/** A window narrower than this, compared with its height, has no room for four people side by side. */
const ROW_ASPECT = 1.1;

/** A phone held sideways: the title takes a bigger share of the window, so everybody stands lower. */
const FLAT_ASPECT = 1.9;

/** Meters that fit from side to side at 1 meter from the lens, in a square window. */
const WIDTH_PER_METER = 2 * Math.tan(MathUtils.degToRad(33 / 2));
const ROW_METERS = 9.2;
const SQUARE_METERS = 4.3;

const ROW_AWAY = 9.6;
const SQUARE_AWAY = 12.3;

export interface Gathering {
  /** One place for each person of the room. */
  readonly spots: readonly GroundPoint[];
  readonly portrait: Portrait;
}

function around(spots: readonly GroundPoint[]): GroundPoint[] {
  return spots.map(({ x, z }) => ({ x: BANDSTAND.x + x, z: BANDSTAND.z + z }));
}

/** Everybody in front of the bandstand, side by side, for a window of this shape. */
export function gatherFor(aspect: number): Gathering {
  if (aspect < ROW_ASPECT) {
    return {
      spots: around(SQUARE),
      portrait: {
        look: { x: BANDSTAND.x, y: 0.75, z: BANDSTAND.z + 5.9 },
        tilt: 0.82,
        away: Math.max(SQUARE_AWAY, SQUARE_METERS / (WIDTH_PER_METER * aspect)),
      },
    };
  }

  return {
    spots: around(ROW),
    portrait: {
      look: { x: BANDSTAND.x, y: aspect > FLAT_ASPECT ? 1.15 : 0.85, z: BANDSTAND.z + 4.8 },
      tilt: 0.21,
      away: Math.max(ROW_AWAY, ROW_METERS / (WIDTH_PER_METER * aspect)),
    },
  };
}
