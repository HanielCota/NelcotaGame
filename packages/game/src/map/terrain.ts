import { clamp, lerp, smoothstep } from "../geometry/blend";
import { distanceToLines, type TracedLine, traceLine } from "../geometry/line";
import { noiseAt } from "../geometry/noise";
import {
  distanceToArea,
  distanceToAreas,
  FAR_METERS,
  type GroundArea,
  type GroundPoint,
  reachIn,
} from "../geometry/shapes";
import { BACKLANDS_GROUND } from "./lands/backlands-ground";
import { BEACH_GROUND } from "./lands/beach-ground";
import { HEART_GROUND } from "./lands/heart/heart-ground";
import { type LandGround, type LandName, landNameAt } from "./lands/land";
import { MEADOW_GROUND } from "./lands/meadow";
import type { Deck } from "./waters";

const BED_METERS = 0.75;
const SHALLOW_BED_METERS = 0.36;
const JOIN_METERS = 3;
const FORD_END_METERS = 1.2;

/** Where the mud or the dust ends, as `reachIn` counts it, and how much the waves move this border. */
const SOIL_EDGE = { start: 0.75, end: 1.15, waves: 0.22 };
const GOLD_EDGE = { start: 0.75, end: 1.25, waves: 0.12 };

/** Where the ground starts to go down, in meters to the water, and where it stops. */
const BANK = { start: 0.12, end: -1.1 };

/** What there is in one point of the ground. */
export interface TerrainPoint {
  /** Meters to the edge of the nearest trail. Negative on the trail. */
  path: number;
  /** Meters to the nearest water. Negative in the water. */
  water: number;
  /** From 0 to 1, how much of the ground the golden leaves cover. */
  gold: number;
  /** From -1, the pale ground of the land, to 1, the dark one. 0 is common earth. */
  soil: number;
  /** From 0 to 1, how close the bed of the water is to the surface: all of it in the marsh. */
  shallow: number;
}

/** The ground of a land, with its lines already smooth. */
interface TracedGround extends Omit<LandGround, "trails" | "brooks" | "fords"> {
  readonly trails: readonly TracedLine[];
  readonly brooks: readonly TracedLine[];
  readonly fords: readonly TracedLine[];
}

function traceGround(ground: LandGround): TracedGround {
  return {
    ...ground,
    trails: ground.trails.map(traceLine),
    brooks: ground.brooks.map(traceLine),
    fords: ground.fords.map(traceLine),
  };
}

const GROUNDS: Readonly<Record<LandName, TracedGround>> = {
  meadow: traceGround(MEADOW_GROUND),
  beach: traceGround(BEACH_GROUND),
  backlands: traceGround(BACKLANDS_GROUND),
  heart: traceGround(HEART_GROUND),
};

/** Slow and quick waves together, from about -1 to 1. Each key gives another drawing. */
export function wavesAt(x: number, z: number, key: number): number {
  return noiseAt(x * 0.42, key * 7.3, z * 0.42) + noiseAt(x * 1.25, key * 3.1, z * 1.25) * 0.45;
}

/** No wave is higher: each corner of the noise pulls with two shares of at most 1. */
const HIGHEST_WAVE = 2 * 1.45;

/** So far that no wave brings the area here. Most of the map is, and there the waves are not made. */
function isBeyond(reach: number, { end, waves }: typeof SOIL_EDGE): boolean {
  return reach > end + HIGHEST_WAVE * waves;
}

/** The smaller of two distances, with a round corner where the two shapes meet. */
function joinSmoothly(first: number, second: number): number {
  const near = Math.max(JOIN_METERS - Math.abs(first - second), 0) / JOIN_METERS;

  return Math.min(first, second) - (near * near * JOIN_METERS) / 4;
}

/**
 * Meters to round pools that became one. Water washes away the sharp points of ground between two
 * of them, so the shore turns softly.
 */
function distanceToPools(pools: readonly GroundArea[], x: number, z: number): number {
  let nearest = FAR_METERS;

  for (const pool of pools) {
    const distance = distanceToArea(pool, x, z);

    if (distance < FAR_METERS) {
      nearest = nearest < FAR_METERS ? joinSmoothly(nearest, distance) : distance;
    }
  }

  return nearest;
}

/** The waves of one kind of border: which drawing, and how many meters it moves. */
interface Roughness {
  key: number;
  meters: number;
}

const TRAIL_EDGE: Roughness = { key: 1, meters: 0.62 };
const LAGOON_EDGE: Roughness = { key: 2, meters: 0.8 };
const NARROW_EDGE: Roughness = { key: 3, meters: 0.35 };

/**
 * Feet and rain never leave a straight border. The waves are part of the map, and not only of the
 * paint, so what stops a player is always what the player sees.
 */
function roughen(distance: number, { key, meters }: Roughness, x: number, z: number): number {
  return distance >= FAR_METERS ? distance : distance + wavesAt(x, z, key) * meters;
}

function pathAt(x: number, z: number): number {
  const { trails, clearings } = GROUNDS[landNameAt(x)];
  const path = joinSmoothly(distanceToLines(trails, x, z), distanceToAreas(clearings, x, z));

  return roughen(path, TRAIL_EDGE, x, z);
}

/** Meters to the water, without computing the trails or ground colors. */
export function waterAt(x: number, z: number): number {
  const { pools, narrowPools, brooks } = GROUNDS[landNameAt(x)];
  const still = distanceToPools(pools, x, z);
  const running = distanceToLines(brooks, x, z);
  const lagoon = roughen(still, LAGOON_EDGE, x, z);

  // The puddles and the brook are too narrow for waves as big as the ones of the lagoon.
  const narrow = joinSmoothly(running, distanceToPools(narrowPools, x, z));

  return joinSmoothly(lagoon, roughen(narrow, NARROW_EDGE, x, z));
}

/** `reachIn` of the nearest of them. Infinity without any. */
function reachInAny(areas: readonly GroundArea[], x: number, z: number): number {
  let nearest = Infinity;

  for (const area of areas) {
    nearest = Math.min(nearest, reachIn(area, x, z));
  }

  return nearest;
}

function soilAt(x: number, z: number): number {
  const { dark, pale } = GROUNDS[landNameAt(x)];
  const toDark = reachInAny(dark, x, z);
  const toPale = reachInAny(pale, x, z);

  if (isBeyond(Math.min(toDark, toPale), SOIL_EDGE)) {
    return 0;
  }

  const { start, end } = SOIL_EDGE;
  const waves = wavesAt(x * 0.8, z * 0.8, 4) * SOIL_EDGE.waves;
  const darkness = 1 - smoothstep(toDark + waves, start, end);
  const paleness = 1 - smoothstep(toPale + waves, start, end);

  return darkness - paleness;
}

function goldAt(x: number, z: number): number {
  const reach = reachInAny(GROUNDS[landNameAt(x)].gold, x, z);

  if (isBeyond(reach, GOLD_EDGE)) {
    return 0;
  }

  return 1 - smoothstep(reach + wavesAt(x, z, 5) * GOLD_EDGE.waves, GOLD_EDGE.start, GOLD_EDGE.end);
}

function shallowAt(x: number, z: number, soil: number): number {
  const { fords } = GROUNDS[landNameAt(x)];

  return Math.max(soil, 1 - smoothstep(distanceToLines(fords, x, z), 0, FORD_END_METERS));
}

export function terrainAt(x: number, z: number): TerrainPoint {
  const soil = soilAt(x, z);

  return {
    path: pathAt(x, z),
    water: waterAt(x, z),
    gold: goldAt(x, z),
    soil,
    shallow: shallowAt(x, z, soil),
  };
}

/** The ground is flat, for a fair fight, and only goes down inside the water. */
export function heightAt({ water, shallow }: Pick<TerrainPoint, "water" | "shallow">): number {
  const bed = lerp(BED_METERS, SHALLOW_BED_METERS, shallow);

  return -bed * (1 - smoothstep(water, BANK.end, BANK.start));
}

/** The height of one point of the ground, without asking what only its paint needs to know. */
export function groundHeightAt(x: number, z: number): number {
  const water = waterAt(x, z);

  if (water >= BANK.start) {
    return 0;
  }

  return heightAt({ water, shallow: shallowAt(x, z, soilAt(x, z)) });
}

/** Meters to the side of the planks. Negative on them. */
export function distanceToDeck({ from, to, halfWidth }: Deck, { x, z }: GroundPoint): number {
  const alongX = to.x - from.x;
  const alongZ = to.z - from.z;
  const along = ((x - from.x) * alongX + (z - from.z) * alongZ) / (alongX ** 2 + alongZ ** 2);
  const inside = clamp(along, 0, 1);

  return Math.hypot(x - from.x - alongX * inside, z - from.z - alongZ * inside) - halfWidth;
}
