import type { GroundPoint, Placement } from "../geometry/shapes";

const SUNFLOWER_ROWS = 4;
const SUNFLOWER_COLUMNS = 7;
const METERS_BETWEEN_SUNFLOWERS = 1.05;
const FIRST_SUNFLOWER: GroundPoint = { x: 9.6, z: 23.8 };

/** The cashew trees that give the fruits of the farm. */
export const ORCHARD_TREES: Required<Pick<Placement, "x" | "z" | "turn" | "scale">>[] = [
  { x: 13.6, z: 39, turn: 0.4, scale: 1 },
  { x: -10.4, z: 18.4, turn: 2.3, scale: 1.04 },
  { x: 9, z: 13.4, turn: 4.1, scale: 1 },
  { x: 11, z: 1.6, turn: 5.2, scale: 1.05 },
  { x: 6, z: 7.4, turn: 1.1, scale: 0.95 },
  { x: -21.4, z: -3.4, turn: 3.3, scale: 0.96 },
  { x: -7.4, z: -2.4, turn: 0.9, scale: 1 },
  { x: 14.4, z: -12.6, turn: 2.8, scale: 0.98 },
  { x: 25, z: -23.6, turn: 5.9, scale: 1.02 },
  { x: 38.6, z: -2.6, turn: 4.6, scale: 1 },
  { x: -13.8, z: -13, turn: 1.7, scale: 0.94 },
  { x: -34.6, z: -29.6, turn: 3.9, scale: 1.04 },
  { x: -7.2, z: 24.2, turn: 0.2, scale: 0.98 },
  { x: 14, z: 27.6, turn: 5.5, scale: 0.96 },
];

/** Trees that show with one color, seen from far, where each place is. */
export const YELLOW_IPES: Placement[] = [
  { x: -14.6, z: 47.4 },
  { x: 26.4, z: -32 },
  { x: -15.6, z: -47 },
  { x: 19.8, z: -44 },
  { x: -41.6, z: 28.6 },
];

export const PINK_IPES: Placement[] = [
  { x: 20.6, z: 33.4 },
  { x: -10.4, z: -9.2 },
  { x: -26.2, z: 28.6 },
  { x: 35.6, z: 9.4 },
  { x: -17.6, z: -29.6 },
];

/** Palms that only grow with their feet in the wet ground. */
export const BURITIS: Required<Pick<Placement, "x" | "z" | "turn" | "scale">>[] = [
  { x: -21.6, z: -27.4, turn: 0.3, scale: 1.1 },
  { x: -23.4, z: -29.6, turn: 1.7, scale: 0.88 },
  { x: -19, z: -26.2, turn: 2.9, scale: 0.96 },
  { x: -34.2, z: -18.6, turn: 4, scale: 1 },
  { x: -32.4, z: -9, turn: 5, scale: 0.9 },
];

/** Straight rows, because someone planted them. */
export const SUNFLOWERS: GroundPoint[] = Array.from(
  { length: SUNFLOWER_ROWS * SUNFLOWER_COLUMNS },
  (_, index) => ({
    x: FIRST_SUNFLOWER.x + (index % SUNFLOWER_COLUMNS) * METERS_BETWEEN_SUNFLOWERS,
    z: FIRST_SUNFLOWER.z + Math.floor(index / SUNFLOWER_COLUMNS) * METERS_BETWEEN_SUNFLOWERS,
  }),
);
