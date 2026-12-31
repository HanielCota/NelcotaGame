import { groundHeightAt, type GroundPoint, type LandName, LANDS } from "@nelcota/game";
import { DataTexture, FloatType, RedFormat } from "three";

import { doInPieces } from "../drawing/pause";
import { type GroundTile, TILE_METERS, tilesOfGround } from "./tiles";

/** The ground mesh asks for a height every 20 cm and for its slope 10 cm to either side. */
export const POINTS_PER_METER = 10;

/** What one point of the ground and its neighbors need, on each side. */
const SMALLEST_SIDE = 4;

interface FieldPlace {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

function createField(samples: Float32Array<ArrayBuffer>, { left, top, width, height }: FieldPlace) {
  const map = new DataTexture(samples, width, height, RedFormat, FloatType);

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

function wetTilesOf(name: LandName): GroundTile[] {
  return tilesOfGround(LANDS[name].middle).filter((tile) => tile.isWet);
}

/** Only the banks and the water have any relief. Keep two dry samples around the edge. */
function findPlace(wet: readonly GroundTile[], middle: GroundPoint): FieldPlace {
  // Without any water, all of it is as high as its middle.
  if (wet.length === 0) {
    return {
      left: middle.x * POINTS_PER_METER,
      top: middle.z * POINTS_PER_METER,
      width: SMALLEST_SIDE,
      height: SMALLEST_SIDE,
    };
  }

  const xs = wet.map(({ x }) => x);
  const zs = wet.map(({ z }) => z);
  const left = Math.min(...xs) * POINTS_PER_METER - 2;
  const top = Math.min(...zs) * POINTS_PER_METER - 2;
  const width = (Math.max(...xs) + TILE_METERS) * POINTS_PER_METER - left + 3;
  const height = (Math.max(...zs) + TILE_METERS) * POINTS_PER_METER - top + 3;

  return { left, top, width, height };
}

/** Fills the samples, and stops after each row of a tile for who cannot wait for all of them. */
function* measureRows(
  wet: readonly GroundTile[],
  samples: Float32Array,
  { left, top, width }: FieldPlace,
): Generator<undefined> {
  for (const tile of wet) {
    const level = tile.isLevel ? groundHeightAt(tile.x, tile.z) : undefined;

    for (let row = 0; row <= TILE_METERS * POINTS_PER_METER; row += 1) {
      const z = tile.z * POINTS_PER_METER + row;
      for (let column = 0; column <= TILE_METERS * POINTS_PER_METER; column += 1) {
        const x = tile.x * POINTS_PER_METER + column;
        samples[(z - top) * width + x - left] =
          level ?? groundHeightAt(x / POINTS_PER_METER, z / POINTS_PER_METER);
      }

      yield;
    }
  }
}

type Field = ReturnType<typeof createField>;

const fields = new Map<LandName, Field>();

function startField(name: LandName): { rows: Iterable<undefined>; keep: () => Field } {
  const wet = wetTilesOf(name);
  const place = findPlace(wet, LANDS[name].middle);
  const samples = new Float32Array(place.width * place.height);

  return {
    rows: measureRows(wet, samples, place),
    keep() {
      const field = fields.get(name) ?? createField(samples, place);

      fields.set(name, field);

      return field;
    },
  };
}

/** Measures a land a little at a time, before the first tile or skill in it is drawn. */
export async function prepareHeightField(name: LandName): Promise<void> {
  if (fields.has(name)) {
    return;
  }

  const { rows, keep } = startField(name);

  await doInPieces(rows);
  keep();
}

/** Measures each land once. Who did not prepare it waits for all of it here. */
export function heightField(name: LandName = "meadow"): Field {
  const known = fields.get(name);

  if (known !== undefined) {
    return known;
  }

  const { rows, keep } = startField(name);

  Array.from(rows);

  return keep();
}
