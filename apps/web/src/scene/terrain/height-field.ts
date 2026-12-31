import { groundHeightAt } from "@nelcota/game";
import { DataTexture, FloatType, RedFormat } from "three";

import { TILE_METERS, tilesOfGround } from "./tiles";

/** The ground mesh asks for a height every 20 cm and for its slope 10 cm to either side. */
export const POINTS_PER_METER = 10;

/** Only the banks and the water have any relief. Keep two dry samples around the edge. */
function measureGround() {
  const wet = tilesOfGround().filter((tile) => tile.isWet);
  const xs = wet.map(({ x }) => x);
  const zs = wet.map(({ z }) => z);
  const left = Math.min(...xs) * POINTS_PER_METER - 2;
  const top = Math.min(...zs) * POINTS_PER_METER - 2;
  const width = (Math.max(...xs) + TILE_METERS) * POINTS_PER_METER - left + 3;
  const height = (Math.max(...zs) + TILE_METERS) * POINTS_PER_METER - top + 3;
  const samples = new Float64Array(width * height);

  for (const tile of wet) {
    for (let row = 0; row <= TILE_METERS * POINTS_PER_METER; row += 1) {
      const z = tile.z * POINTS_PER_METER + row;
      for (let column = 0; column <= TILE_METERS * POINTS_PER_METER; column += 1) {
        const x = tile.x * POINTS_PER_METER + column;
        samples[(z - top) * width + x - left] = groundHeightAt(
          x / POINTS_PER_METER,
          z / POINTS_PER_METER,
        );
      }
    }
  }

  const map = new DataTexture(new Float32Array(samples), width, height, RedFormat, FloatType);
  map.needsUpdate = true;

  return {
    map,
    left,
    top,
    width,
    height,
    at(x: number, z: number) {
      const column = Math.round(x * POINTS_PER_METER) - left;
      const row = Math.round(z * POINTS_PER_METER) - top;
      if (column < 0 || column >= width || row < 0 || row >= height) {
        return 0;
      }

      return samples[row * width + column] ?? 0;
    },
  };
}

let measured: ReturnType<typeof measureGround> | undefined;

/** The map is fixed. Both the ground mesh and the skill shaders use the same samples. */
export function heightField(): ReturnType<typeof measureGround> {
  measured ??= measureGround();

  return measured;
}
