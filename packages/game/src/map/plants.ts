import { createChance } from "../geometry/chance";
import type { GroundPoint, Placement } from "../geometry/shapes";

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
  { x: 15.4, z: 31.8, turn: 5.5, scale: 0.96 },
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

/** The ages of a sunflower: open, open twice in one stem, still a bud, and heavy with seeds. */
export const SUNFLOWER_KINDS = ["proud", "twins", "young", "old"] as const;

export type SunflowerKind = (typeof SUNFLOWER_KINDS)[number];

export interface Sunflower extends Required<Pick<Placement, "x" | "z" | "turn" | "scale">> {
  kind: SunflowerKind;
}

const FIRST_SUNFLOWER: GroundPoint = { x: 10.2, z: 23.7 };
const METERS_BETWEEN_SUNFLOWERS = 1.05;
const METERS_BETWEEN_ROWS = 1.1;

/** From the north to the south. The camera looks from the south, so the tall ones stay behind. */
const CROP: SunflowerKind[][] = [
  ["proud", "twins", "proud", "proud", "twins", "proud", "proud"],
  ["twins", "proud", "old", "proud", "proud", "twins"],
  ["proud", "young", "proud", "twins", "old", "proud", "twins"],
  ["young", "twins", "young", "young", "twins", "young"],
];

/** Seeds that the birds carried: a few sunflowers alone in the meadow, away from the crop. */
const WILD_SPOTS: GroundPoint[] = [
  { x: 2.2, z: 4.4 },
  { x: -13, z: 12 },
  { x: 16, z: -0.6 },
  { x: -19.2, z: 37.6 },
];
const WILD_GROUP = [
  { kind: "proud", x: 0, z: -0.45 },
  { kind: "twins", x: 0.85, z: 0.05 },
  { kind: "young", x: -0.6, z: 0.4 },
] as const satisfies (GroundPoint & { kind: SunflowerKind })[];

const TURN_RADIANS = 0.35; // they all follow the same sun
const SMALLEST = 0.88;
const SIZE_RANGE = 0.24;

function growSunflower(seed: GroundPoint & { kind: SunflowerKind }, key: number): Sunflower {
  const chance = createChance(key + 5000);

  return {
    ...seed,
    turn: (chance() * 2 - 1) * TURN_RADIANS,
    scale: SMALLEST + chance() * SIZE_RANGE,
  };
}

/** Straight rows, because someone planted them, each one in the gaps of the row behind. */
const cropSeeds = CROP.flatMap((row, rowIndex) =>
  row.map((kind, column) => ({
    kind,
    x: FIRST_SUNFLOWER.x + (column + (rowIndex % 2) / 2) * METERS_BETWEEN_SUNFLOWERS,
    z: FIRST_SUNFLOWER.z + rowIndex * METERS_BETWEEN_ROWS,
  })),
);
const wildSeeds = WILD_SPOTS.flatMap((spot) =>
  WILD_GROUP.map(({ kind, x, z }) => ({ kind, x: spot.x + x, z: spot.z + z })),
);

export const SUNFLOWERS: Sunflower[] = [...cropSeeds, ...wildSeeds].map(growSunflower);
