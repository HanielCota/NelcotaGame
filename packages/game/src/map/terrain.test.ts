import { describe, expect, test } from "bun:test";

import { spacedPoints } from "../geometry/curve";
import { type GroundPoint, pointAhead } from "../geometry/shapes";
import { seenFrom } from "../movement/floor";
import { BANDSTAND, BRIDGE, LANDMARKS } from "./landmarks";
import { KING_TREE, MAP_RADIUS, MARSH, PLACES, QUARRY, STONE_CIRCLE } from "./places";
import { distanceToDeck, heightAt, terrainAt } from "./terrain";
import { TRAILS } from "./trails";
import { BOARDWALKS, PIER } from "./waters";

/** The bridge, the boardwalks and the pier, where people walk over the water. */
function hasWoodUnderTheFeet(step: GroundPoint): boolean {
  const isOnBridge = LANDMARKS.bridge.places.some(
    ({ x, z }) => Math.hypot(step.x - x, step.z - z) < 3.7,
  );

  return isOnBridge || [PIER, ...BOARDWALKS].some((deck) => distanceToDeck(deck, step) < 0);
}

/** For a point seen from the bridge: X runs along it, and Z from one rail to the other. */
function isBetweenTheRails({ x, z }: GroundPoint): boolean {
  return Math.abs(x) < 3.7 && Math.abs(z) < 2;
}

/** How many trails somebody crosses when walking around a place. */
function waysOutOf(place: GroundPoint, radius: number): number {
  const around = Array.from({ length: 360 }, (_, degree) => {
    const angle = (degree * Math.PI) / 180;

    return terrainAt(place.x + Math.cos(angle) * radius, place.z + Math.sin(angle) * radius);
  });

  return around.filter(({ path }, index) => path < 0 && (around.at(index - 1)?.path ?? 0) >= 0)
    .length;
}

const steps = TRAILS.flatMap(({ points }) => spacedPoints(points, 0.3));

describe("terrain", () => {
  test("keeps the middle of every trail free of grass", () => {
    const covered = steps.filter(({ x, z }) => terrainAt(x, z).path >= 0);

    expect(covered).toEqual([]);
  });

  test("never sends a trail into the water without wood under the feet", () => {
    const wet = steps
      .filter(({ x, z }) => terrainAt(x, z).water < 0)
      .filter((step) => !hasWoodUnderTheFeet(step));

    expect(wet).toEqual([]);
  });

  test("leads the trail through the middle of the bridge, from one end to the other", () => {
    const onBridge = steps.map((step) => seenFrom(BRIDGE, step)).filter(isBetweenTheRails);
    const alongs = onBridge.map(({ x }) => x);

    expect(Math.min(...alongs)).toBeLessThan(-3.3);
    expect(Math.max(...alongs)).toBeGreaterThan(3.3);
    expect(Math.max(...onBridge.map(({ z }) => Math.abs(z)))).toBeLessThan(0.25);
  });

  test("brings the trail to the first plank of the pier, which is at the shore", () => {
    const { from } = PIER;

    expect(terrainAt(from.x + 0.3, from.z).path).toBeLessThan(0);
    expect(terrainAt(from.x, from.z).water).toBeGreaterThan(0);
    expect(terrainAt(from.x - 1.5, from.z).water).toBeLessThan(0);
  });

  test("gives every place at least two ways out", () => {
    expect(waysOutOf(PLACES.marsh, 12)).toBeGreaterThanOrEqual(2);
    expect(waysOutOf(PLACES.quarry, 13.5)).toBeGreaterThanOrEqual(2);
    expect(waysOutOf(BANDSTAND, 8.5)).toBeGreaterThanOrEqual(2);
    expect(waysOutOf(STONE_CIRCLE, STONE_CIRCLE.radiusX + 1.5)).toBe(3);
  });

  test("keeps the floor of the last fight dry and flat", () => {
    for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
      const edge = terrainAt(
        STONE_CIRCLE.x + Math.cos(angle) * STONE_CIRCLE.radiusX,
        STONE_CIRCLE.z + Math.sin(angle) * STONE_CIRCLE.radiusZ,
      );

      expect(edge.water).toBeGreaterThan(0.5);
      expect(heightAt(edge)).toBeCloseTo(0);
    }
  });

  test("has the mud of the marsh, the dust of the quarry and common earth between them", () => {
    expect(terrainAt(MARSH.x, MARSH.z).soil).toBeCloseTo(1);
    expect(terrainAt(QUARRY.x, QUARRY.z).soil).toBeCloseTo(-1);
    expect(terrainAt(PLACES.ranch.x, PLACES.ranch.z).soil).toBeCloseTo(0);
  });

  test("is lower inside the water, and shallow in the marsh", () => {
    expect(heightAt({ water: 1, shallow: 0 })).toBeCloseTo(0);
    expect(heightAt({ water: -2, shallow: 0 })).toBeLessThan(-0.5);
    expect(heightAt({ water: -2, shallow: 1 })).toBeGreaterThan(-0.4);
  });

  test("keeps every place inside the map", () => {
    for (const { x, z } of Object.values(PLACES)) {
      expect(Math.hypot(x, z)).toBeLessThan(MAP_RADIUS);
    }
  });
});

test("the border of the mud, the dust and the gold has no jump where the waves stop being made", () => {
  const kinds = [
    { middle: MARSH, kind: "soil" },
    { middle: QUARRY, kind: "soil" },
    { middle: KING_TREE, kind: "gold" },
  ] as const;
  const turns = Array.from({ length: 90 }, (_, index) => (index / 90) * Math.PI * 2);
  const distances = Array.from({ length: 700 }, (_, index) => index * 0.05);
  const jumps = kinds.flatMap(({ middle, kind }) => {
    const valueAt = (turn: number, meters: number): number => {
      const { x, z } = pointAhead(middle, turn, meters);

      return terrainAt(x, z)[kind];
    };

    return turns.flatMap((turn) =>
      distances.filter(
        (meters) => Math.abs(valueAt(turn, meters + 0.05) - valueAt(turn, meters)) > 0.1,
      ),
    );
  });

  expect(jumps).toEqual([]);
});

test("the ground is bare in the middle of the marsh and in all of the quarry, up to its wall", () => {
  const turns = Array.from({ length: 36 }, (_, index) => (index / 36) * Math.PI * 2);
  const covered = turns
    .flatMap((turn) => [pointAhead(MARSH, turn, 5), pointAhead(QUARRY, turn, 7)])
    .filter(({ x, z }) => terrainAt(x, z).path >= 0);

  expect(covered).toEqual([]);
});
