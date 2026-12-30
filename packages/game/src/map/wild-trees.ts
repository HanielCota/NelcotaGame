import { lerp } from "../geometry/blend";
import { disc, distanceToArea, type GroundArea, type Placement } from "../geometry/shapes";
import { MAP_RADIUS, RANCH, STONE_CIRCLE } from "./places";
import { scatter, type Spot } from "./scatter";
import { terrainAt, wavesAt } from "./terrain";

const FOREST_METERS = 12; // how thick the forest around the map is
const ROOM_METERS = 2.6;
const CROWN_HIDES_METERS = 3.6;

/** This far from every trail, nobody walks by. */
const FORGOTTEN_METERS = 5.2;

/** The people of the ranch keep the land around it open. */
const RANCH_METERS = 5;

/** The crown of the King Cashew Tree is as wide as this. */
const KING_CROWN: GroundArea = { x: 0, z: -61, radiusX: 12, radiusZ: 10 };

/** A tall crown hides what is behind it, and the players need to see the trails and the fight. */
function hidesTheWay({ x, z }: Spot): boolean {
  return (
    terrainAt(x, z - CROWN_HIDES_METERS).path < 1.6 ||
    distanceToArea(STONE_CIRCLE, x, z) < 5 ||
    distanceToArea(KING_CROWN, x, z) < 0
  );
}

function growsTree(spot: Spot): boolean {
  const { x, z, terrain, built, chance } = spot;

  if (Math.min(terrain.path, terrain.water, built) < ROOM_METERS || hidesTheWay(spot)) {
    return false;
  }

  const outside = Math.hypot(x, z) - MAP_RADIUS;

  // The camera looks from the south, so tall trees there would hide the player.
  const edge = z > Math.abs(x) * 0.75 ? 2.5 : -1;

  if (outside > edge) {
    return outside < FOREST_METERS;
  }

  if (distanceToArea(RANCH, x, z) < RANCH_METERS) {
    return false;
  }

  const isGrove = wavesAt(x * 0.3, z * 0.3, 6) > 0.12;

  // Where no trail goes, the forest takes the land back, so no field is empty without a reason.
  if (terrain.path > FORGOTTEN_METERS) {
    return chance < (isGrove ? 0.6 : 0.34);
  }

  // Closer to the trails, trees keep company and leave open fields between them.
  return chance < (isGrove ? 0.22 : 0.025);
}

/** The forest around the map, and the trees that grew alone inside it. */
export const WILD_TREES: Required<Pick<Placement, "x" | "z" | "turn" | "scale">>[] = scatter({
  squareMeters: 3.3,
  key: 21,
  within: disc(0, 0, MAP_RADIUS + FOREST_METERS),
  accept: growsTree,
}).map(({ x, z, turn, size }) => ({ x, z, turn, scale: lerp(0.95, 1.45, size) }));
