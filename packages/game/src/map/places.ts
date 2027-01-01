import { disc, type GroundArea, type GroundPoint } from "../geometry/shapes";

/** The forest around this circle closes the map. */
export const MAP_RADIUS = 56;

/** Nobody walks farther than this from the middle, a little before the forest closes. */
export const WALK_RADIUS = 50;

/** The floor of the last fight: slabs in circles around a carved sun. */
export const STONE_CIRCLE: GroundArea = disc(0, -37, 13.2);

/** The tree of the last fight, behind the stone circle. */
export const KING_TREE: GroundPoint = { x: 0, z: -58.5 };

/** Black mud, all of it bare, around the pool that the brook fills. */
export const MARSH: GroundArea = { x: -24.4, z: -20, radiusX: 11.6, radiusZ: 8.8 };

/** Pale dust, up to the steps that people cut. The Caju de Pedra fights in its middle. */
export const QUARRY: GroundArea = disc(33, 19.7, 12.4);

/** Bare ground in front of the mine, beside the cliff. The Caju Dourado fights in its middle. */
export const MINE: GroundArea = disc(33, -24.5, 8.6);

/** Home: the house, the campfire, the stall and the training yard, up to the fences. */
export const RANCH: GroundArea = disc(0, 37, 13);

/** Where people arrive in each place. */
export const PLACES = {
  ranch: { x: -0.8, z: 35.6 },
  crossroads: { x: -3, z: 5 },
  bandstand: { x: 25.5, z: -2.9 },
  lagoon: { x: -26, z: 6.6 },
  marsh: { x: -24.5, z: -20 },
  quarry: { x: 24.4, z: 20.4 },
  stoneCircle: { x: 0, z: -38 },
} as const satisfies Record<string, GroundPoint>;

export type PlaceName = keyof typeof PLACES;
