import { createChance } from "../geometry/chance";
import { distanceToAreas, type GroundArea, type GroundPoint } from "../geometry/shapes";
import { COVERED } from "./landmarks";
import { isPaved } from "./stone-circle";
import { distanceToDeck, terrainAt, type TerrainPoint } from "./terrain";
import { BOARDWALK, PIER } from "./waters";

/** One place chosen for a plant or a stone, with fixed random numbers from 0 to 1. */
export interface Spot extends GroundPoint {
  terrain: TerrainPoint;
  /** Meters to the nearest thing that people built or planted. Negative under it. */
  built: number;
  paved: boolean;
  chance: number;
  size: number;
  turn: number;
}

export interface ScatterPlan {
  /** One thing per square of this size, before the choice. */
  squareMeters: number;
  /** The same key always gives the same places. */
  key: number;
  /** The whole circle is inside a square of ground around it. */
  within: GroundArea;
  accept: (spot: Spot) => boolean;
}

const COLUMNS = 4096; // more than any row of spots, so two spots never share a number

function builtAt(point: GroundPoint): number {
  return Math.min(
    distanceToAreas(COVERED, point.x, point.z),
    distanceToDeck(PIER, point),
    distanceToDeck(BOARDWALK, point),
  );
}

/** Spreads things over the ground and keeps the ones that are accepted. */
export function scatter({ squareMeters, key, within, accept }: ScatterPlan): Spot[] {
  const spots: Spot[] = [];
  const rows = Math.floor((within.radiusZ * 2) / squareMeters);
  const columns = Math.floor((within.radiusX * 2) / squareMeters);

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const chance = createChance(key * 7919 + row * COLUMNS + column);
      const acrossX = column + chance();
      const x = within.x - within.radiusX + acrossX * squareMeters;
      const z = within.z - within.radiusZ + (row + chance()) * squareMeters;
      const spot = {
        x,
        z,
        terrain: terrainAt(x, z),
        built: builtAt({ x, z }),
        paved: isPaved(x, z),
        chance: chance(),
        size: chance(),
        turn: chance() * Math.PI * 2,
      };

      if (accept(spot)) {
        spots.push(spot);
      }
    }
  }

  return spots;
}
