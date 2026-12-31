import { groundHeightAt, type GroundPoint, LANDS, waterAt } from "@nelcota/game";

/** Half of the ground that is drawn: bigger than the map, so the camera never sees its end. */
export const GROUND_HALF_SIZE = 80;

export const TILE_METERS = 10;

const PROBE_METERS = 1.25;
const BANK_METERS = 0.12; // where the ground starts to go down

/** One square of the ground, from its north-west corner. */
export interface GroundTile {
  x: number;
  z: number;
  /** Some water is in it, or so close that the ground already goes down. */
  isWet: boolean;
  /** All of it is at the same height: dry ground, or the bottom of the open sea. */
  isLevel: boolean;
}

/** How deep a bed is before it may still be a bank, in meters from the water. */
const OPEN_WATER_METERS = -1.3;
const LEVEL_METERS = 0.001;

function probe(startX: number, startZ: number): Pick<GroundTile, "isWet" | "isLevel"> {
  let nearest = Infinity;
  let farthest = -Infinity;
  let highest = -Infinity;
  let lowest = Infinity;

  for (let across = 0; across <= TILE_METERS; across += PROBE_METERS) {
    for (let down = 0; down <= TILE_METERS; down += PROBE_METERS) {
      const water = waterAt(startX + across, startZ + down);
      const height = groundHeightAt(startX + across, startZ + down);

      nearest = Math.min(nearest, water);
      farthest = Math.max(farthest, water);
      highest = Math.max(highest, height);
      lowest = Math.min(lowest, height);
    }
  }

  const isWet = nearest < BANK_METERS + PROBE_METERS;
  const isSea = farthest < OPEN_WATER_METERS && highest - lowest < LEVEL_METERS;

  return { isWet, isLevel: !isWet || isSea };
}

function findTiles(middle: GroundPoint): GroundTile[] {
  const tiles: GroundTile[] = [];

  for (let across = -GROUND_HALF_SIZE; across < GROUND_HALF_SIZE; across += TILE_METERS) {
    for (let down = -GROUND_HALF_SIZE; down < GROUND_HALF_SIZE; down += TILE_METERS) {
      const x = middle.x + across;
      const z = middle.z + down;

      tiles.push({ x, z, ...probe(x, z) });
    }
  }

  return tiles;
}

const byMiddle = new Map<GroundPoint, GroundTile[]>();

/** The water, earth and height texture all use the same tile boundaries. */
export function tilesOfGround(middle: GroundPoint = LANDS.meadow.middle): GroundTile[] {
  const known = byMiddle.get(middle);

  if (known !== undefined) {
    return known;
  }

  const tiles = findTiles(middle);

  byMiddle.set(middle, tiles);

  return tiles;
}
