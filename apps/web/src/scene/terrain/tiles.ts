import { waterAt } from "@nelcota/game";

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
}

function touchesWater(startX: number, startZ: number): boolean {
  for (let across = 0; across <= TILE_METERS; across += PROBE_METERS) {
    for (let down = 0; down <= TILE_METERS; down += PROBE_METERS) {
      if (waterAt(startX + across, startZ + down) < BANK_METERS + PROBE_METERS) {
        return true;
      }
    }
  }

  return false;
}

function findTiles(): GroundTile[] {
  const tiles: GroundTile[] = [];

  for (let x = -GROUND_HALF_SIZE; x < GROUND_HALF_SIZE; x += TILE_METERS) {
    for (let z = -GROUND_HALF_SIZE; z < GROUND_HALF_SIZE; z += TILE_METERS) {
      tiles.push({ x, z, isWet: touchesWater(x, z) });
    }
  }

  return tiles;
}

let tiles: GroundTile[] | undefined;

/** The water, earth and height texture all use the same tile boundaries. */
export function tilesOfGround(): GroundTile[] {
  tiles ??= findTiles();

  return tiles;
}
