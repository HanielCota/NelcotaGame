import { describe, expect, test } from "bun:test";

import { placeEnemies } from "../../enemies/perches";
import { spacedPoints } from "../../geometry/curve";
import { distanceToLine, traceLine } from "../../geometry/line";
import {
  distanceToArea,
  type GroundPoint,
  metersBetween,
  type Placement,
} from "../../geometry/shapes";
import { MAP_RADIUS } from "../places";
import { terrainAt } from "../terrain";
import { BACKLANDS } from "./backlands";
import { BACKLANDS_GROUND } from "./backlands-ground";
import { BEACH } from "./beach";
import { BEACH_GROUND } from "./beach-ground";
import { type Land, LAND_NAMES, landNameAt, THING_KINDS } from "./land";
import { LANDS, metersFromMiddle } from "./lands";
import { thingsOf } from "./wild";

/** What people walk around in the open ground of a place on purpose. */
const ON_THE_WAY = new Set(["campfire", "bench", "stall", "canoe", "menhir", "menhirBroken"]);
const IN_THE_WATER = new Set(["canoe", "log", "rocks", "raft"]);

interface Thing extends Placement {
  readonly kind: string;
}

function thingsIn(name: "beach" | "backlands"): Thing[] {
  const land = LANDS[name];

  return [
    ...Object.entries(land.landmarks).flatMap(([kind, { places }]) =>
      places.map((place) => ({ ...place, kind })),
    ),
    ...THING_KINDS.flatMap((kind) => thingsOf(land, kind).map((place) => ({ ...place, kind }))),
  ];
}

function metersToVillage({ x, z }: GroundPoint, { home }: Land): number {
  return home === null ? Infinity : distanceToArea(home, x, z);
}

function isOnTheWay({ kind, x, z }: Thing): boolean {
  return !ON_THE_WAY.has(kind) && terrainAt(x, z).path < 0.3;
}

function isDrowned({ kind, x, z }: Thing): boolean {
  return !IN_THE_WATER.has(kind) && terrainAt(x, z).water < 0.4;
}

function hasNoRoom(tree: Placement, things: readonly Thing[]): boolean {
  const { path, water } = terrainAt(tree.x, tree.z);

  return (
    path < 1.2 ||
    water < 0.5 ||
    metersFromMiddle(tree) > MAP_RADIUS - 6 ||
    things.some((thing) => metersBetween(tree, thing) < 1.9)
  );
}

test("every point of a land knows in which one it is", () => {
  for (const name of LAND_NAMES) {
    const { middle, places } = LANDS[name];

    expect(landNameAt(middle.x - MAP_RADIUS * 2)).toBe(name);
    expect(landNameAt(middle.x + MAP_RADIUS * 2)).toBe(name);
    expect(Object.values(places).filter((place) => metersFromMiddle(place) > MAP_RADIUS)).toEqual(
      [],
    );
  }
});

describe.each([
  [BEACH, BEACH_GROUND, 4],
  [BACKLANDS, BACKLANDS_GROUND, 5],
] as const)("the $name", (land, ground, phase) => {
  const { arena, fences, orchard } = land;
  const things = thingsIn(land.name === "beach" ? "beach" : "backlands");

  test("has no trail with something in the way", () => {
    expect(things.filter(isOnTheWay)).toEqual([]);
  });

  test("keeps in the water only what belongs there", () => {
    expect(things.filter(isDrowned)).toEqual([]);
  });

  test("has its cashew trees on dry ground, beside the trails and never inside something", () => {
    expect(orchard.filter((tree) => hasNoRoom(tree, things))).toEqual([]);
  });

  test("grows a whole group of cashews in each tree outside the village", () => {
    const wild = orchard.filter((tree) => metersToVillage(tree, land) >= 6);
    const enemies = placeEnemies(phase);

    expect(wild.length).toBeGreaterThanOrEqual(11);
    expect(enemies.length).toBeGreaterThanOrEqual(wild.length * 5);
    expect(enemies.filter(({ home }) => metersToVillage(home, land) < 0)).toEqual([]);
  });

  test("leaves the floor of the last fight free", () => {
    const inside = things.filter(({ x, z }) => distanceToArea(arena, x, z) < -1);

    expect(inside).toEqual([]);
  });

  test("has a gate in each fence where a trail passes", () => {
    const rails = fences.map((points) => traceLine({ halfWidth: 0, points: [...points] }));
    const steps = ground.trails.flatMap(({ points }) => spacedPoints(points, 0.3));

    expect(
      steps.filter(({ x, z }) => rails.some((rail) => distanceToLine(rail, x, z) < 1)),
    ).toEqual([]);
  });
});
