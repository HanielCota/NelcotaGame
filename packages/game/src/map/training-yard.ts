import { disc, type GroundArea, type GroundPoint } from "../geometry/shapes";

export interface DummySpot extends GroundPoint {
  readonly kind: "straw" | "striker";
}

/** Where the people of the ranch train, on the grass beside the campfire. */
export const DUMMY_SPOTS = [
  { kind: "straw", x: -4.7, z: 37.8 },
  { kind: "straw", x: -7.8, z: 38.8 },
  { kind: "striker", x: -3.2, z: 41.4 },
] as const;

/** Nothing tall grows where feet are always turning. */
export const TRAINING_YARD: GroundArea[] = DUMMY_SPOTS.map(({ x, z }) => disc(x, z, 1.1));
