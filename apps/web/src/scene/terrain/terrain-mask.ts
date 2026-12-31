import { currentAt, type GroundPoint, terrainAt, type TerrainPoint } from "@nelcota/game";
import {
  ClampToEdgeWrapping,
  DataTexture,
  DataUtils,
  DefaultLoadingManager,
  HalfFloatType,
  LinearFilter,
  RGBAFormat,
} from "three";
import { texture, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { pause } from "../drawing/pause";
import { deepnessOf, metersToShore } from "../water/water-level";
import { GROUND_HALF_SIZE } from "./tiles";

const GROUND_METERS = GROUND_HALF_SIZE * 2;
const POINTS_PER_METER = 4;
const SIDE = GROUND_METERS * POINTS_PER_METER;

/** The page answers again after these. They take about 15 ms, the time of one frame. */
const ROWS_AT_ONCE = 32;

/** The answers of terrainAt that the ground is painted with, inside a material. */
export type TerrainHere = Record<Exclude<keyof TerrainPoint, "shallow">, Node<"float">>;

/** What the water needs to know about one point of it, inside a material. */
export interface WaterHere {
  /** Meters to where the surface touches the bank. Negative under water. */
  shore: Node<"float">;
  current: Node<"vec2">;
  /** 0 where feet can go and 1 where the water is too deep for them. */
  deepness: Node<"float">;
}

/** The map, ready to be asked about any point (x, z) inside a material. */
export interface TerrainMask {
  terrainOf: (place: Node<"vec2">) => TerrainHere;
  waterOf: (place: Node<"vec2">) => WaterHere;
}

function createMask(points: Uint16Array<ArrayBuffer>): DataTexture {
  const mask = new DataTexture(points, SIDE, SIDE, RGBAFormat, HalfFloatType);

  mask.minFilter = LinearFilter;
  mask.magFilter = LinearFilter;
  mask.wrapS = ClampToEdgeWrapping;
  mask.wrapT = ClampToEdgeWrapping;
  mask.needsUpdate = true;

  return mask;
}

/**
 * Writes what there is in each point of a line of the ground. The channels are written one by one
 * because there are millions of them, and this way it creates no lists.
 */
function writeRow(
  row: number,
  middle: GroundPoint,
  { land, water }: Record<"land" | "water", Uint16Array>,
): void {
  const z = middle.z + (row + 0.5) / POINTS_PER_METER - GROUND_HALF_SIZE;

  for (let column = 0; column < SIDE; column += 1) {
    const x = middle.x + (column + 0.5) / POINTS_PER_METER - GROUND_HALF_SIZE;
    const here = terrainAt(x, z);
    const current = currentAt(x, z);
    const first = (row * SIDE + column) * 4;

    land[first] = DataUtils.toHalfFloat(here.path);
    land[first + 1] = DataUtils.toHalfFloat(here.water);
    land[first + 2] = DataUtils.toHalfFloat(here.gold);
    land[first + 3] = DataUtils.toHalfFloat(here.soil);

    water[first] = DataUtils.toHalfFloat(metersToShore(here));
    water[first + 1] = DataUtils.toHalfFloat(current.x);
    water[first + 2] = DataUtils.toHalfFloat(current.z);
    water[first + 3] = DataUtils.toHalfFloat(deepnessOf(here));
  }
}

/** Reads a whole land a few lines at a time, so the graphics card can ask it about any point. */
export async function readTerrain(middle: GroundPoint = { x: 0, z: 0 }): Promise<TerrainMask> {
  const { signal } = DefaultLoadingManager.abortController;
  const land = new Uint16Array(SIDE * SIDE * 4);
  const water = new Uint16Array(SIDE * SIDE * 4);

  for (let row = 0; row < SIDE; row += 1) {
    if (row % ROWS_AT_ONCE === 0) {
      // eslint-disable-next-line no-await-in-loop -- the pause between the lines is the point
      await pause();
      signal.throwIfAborted();
    }

    writeRow(row, middle, { land, water });
  }

  const landMask = createMask(land);
  const waterMask = createMask(water);
  const toMask = (place: Node<"vec2">): Node<"vec2"> =>
    place.sub(vec2(middle.x, middle.z)).div(GROUND_METERS).add(0.5);

  return {
    terrainOf(place) {
      const here = texture(landMask, toMask(place));

      return { path: here.r, water: here.g, gold: here.b, soil: here.a };
    },
    waterOf(place) {
      const here = texture(waterMask, toMask(place));

      return { shore: here.r, current: here.gb, deepness: here.a };
    },
  };
}
