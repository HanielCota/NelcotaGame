import { createChance } from "../geometry/chance";
import type { GroundArea, GroundPoint } from "../geometry/shapes";
import { builtAt } from "./lands/covered";
import { isPaved } from "./stone-circle";
import { terrainAt, type TerrainPoint } from "./terrain";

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

/** Spreads things over the ground, one row after the other, and keeps the ones that are accepted. */
export function* scatterByRow({
  squareMeters,
  key,
  within,
  accept,
}: ScatterPlan): Generator<Spot[]> {
  const rows = Math.floor((within.radiusZ * 2) / squareMeters);
  const columns = Math.floor((within.radiusX * 2) / squareMeters);

  for (let row = 0; row < rows; row += 1) {
    const spots: Spot[] = [];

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

    yield spots;
  }
}

/** All the rows at once. */
export function scatter(plan: ScatterPlan): Spot[] {
  return [...scatterByRow(plan)].flat();
}
