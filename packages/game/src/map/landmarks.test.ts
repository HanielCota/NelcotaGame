import { expect, test } from "bun:test";

import { disc, distanceToAreas, type Placement } from "../geometry/shapes";
import { FENCE_POSTS, HOUSE, type LandmarkKind, LANDMARKS, MILL } from "./landmarks";
import { MAP_RADIUS } from "./places";
import { BURITIS, ORCHARD_TREES, PINK_IPES, SUNFLOWERS, YELLOW_IPES } from "./plants";
import { STANDING_STONES } from "./stone-circle";
import { terrainAt } from "./terrain";
import { WILD_TREES } from "./wild-trees";

/** What people cross, or what stands in the open ground of a place on purpose. */
const ON_THE_WAY = new Set<string>([
  "bridge",
  "arch",
  "campfire",
  "bandstand",
  "bench",
  "hoist",
  "blocks",
  "pickaxe",
  "cart",
] satisfies LandmarkKind[]);
const IN_THE_WATER = new Set<string>(["bridge", "canoe", "log"] satisfies LandmarkKind[]);

const things = Object.entries(LANDMARKS).flatMap(([kind, { places }]) =>
  places.map(({ x, z }) => ({ kind, x, z, ...terrainAt(x, z) })),
);
const blocking = things.filter(({ kind, path }) => !ON_THE_WAY.has(kind) && path < 0.3);
const drowned = things.filter(({ kind, water }) => !IN_THE_WATER.has(kind) && water < 0.4);

const lostTrees = [...ORCHARD_TREES, ...YELLOW_IPES, ...PINK_IPES, ...BURITIS].filter(
  ({ x, z }) => {
    const { path, water } = terrainAt(x, z);

    return path < 1.2 || water < 0.3 || Math.hypot(x, z) > MAP_RADIUS;
  },
);

const rooms = Object.values(LANDMARKS).flatMap(({ room, places }) =>
  places.map(({ x, z, scale = 1 }: Placement) => disc(x, z, room * scale)),
);
const lostSunflowers = SUNFLOWERS.filter(({ x, z }) => {
  const { path, water } = terrainAt(x, z);

  return Math.min(path, water) < 0.3 || distanceToAreas(rooms, x, z) < 0;
});

const CROWN_RADIUS = 2.4;
const CROWN_HIDES_METERS = 4.5;
const trees = [...ORCHARD_TREES, ...YELLOW_IPES, ...PINK_IPES, ...WILD_TREES];
const hiddenSunflowers = SUNFLOWERS.filter((flower) =>
  trees.some(({ x, z }) => {
    const south = z - flower.z;

    return Math.abs(x - flower.x) < CROWN_RADIUS && south > -1 && south < CROWN_HIDES_METERS;
  }),
);

test("nothing that people left blocks a trail", () => {
  expect(blocking).toEqual([]);
});

test("a trail arrives at the steps of the house and at the door of the mill", () => {
  expect(terrainAt(HOUSE.x + 0.6, HOUSE.z + 5.4).path).toBeLessThan(0);
  expect(terrainAt(MILL.x, MILL.z + 3.8).path).toBeLessThan(0);
});

test("the wheel of the mill is over the water, and its walls are not", () => {
  expect(terrainAt(MILL.x + 2.7, MILL.z).water).toBeLessThan(0);
  expect(terrainAt(MILL.x + 2, MILL.z + 2.4).water).toBeGreaterThan(0);
});

test("only what belongs to the water stands in it", () => {
  expect(drowned).toEqual([]);
});

test("no tree grows on a trail, in the water or outside the map", () => {
  expect(lostTrees).toEqual([]);
});

test("no sunflower grows on a trail, in the water or inside something", () => {
  expect(lostSunflowers).toEqual([]);
});

test("no crown hides a sunflower from the camera, which looks from the south", () => {
  expect(hiddenSunflowers).toEqual([]);
});

test("every corner of a fence has one post, never two in the same place", () => {
  const places = FENCE_POSTS.flat().map(({ x, z }) => `${x.toFixed(2)},${z.toFixed(2)}`);

  expect(new Set(places).size).toBe(places.length);
});

test("twelve old stones look at the carved sun, and none closes an entrance", () => {
  expect(STANDING_STONES).toHaveLength(12);

  for (const { x, z } of STANDING_STONES) {
    expect(terrainAt(x, z).path).toBeGreaterThan(1);
  }
});
