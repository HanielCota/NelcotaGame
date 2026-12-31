import { expect, test } from "bun:test";

import { spacedPoints } from "../geometry/curve";
import { distanceToAreas, type GroundPoint, metersBetween } from "../geometry/shapes";
import { LANDMARKS, MILL } from "./landmarks";
import { BACKLANDS_GROUND } from "./lands/backlands-ground";
import { BEACH_GROUND } from "./lands/beach-ground";
import { HEART_GROUND } from "./lands/heart/heart-ground";
import type { LandGround } from "./lands/land";
import { LANDS, metersFromMiddle } from "./lands/lands";
import { MEADOW_GROUND } from "./lands/meadow";
import { MAP_RADIUS, PLACES } from "./places";
import { terrainAt } from "./terrain";
import { BROOKS, currentAt, WATERFALL } from "./waters";

const GROUNDS = [MEADOW_GROUND, BEACH_GROUND, BACKLANDS_GROUND, HEART_GROUND];

/** It falls from the cliff, or it leaves the map through the forest. */
function comesFromOutside(end: GroundPoint): boolean {
  return metersBetween(end, WATERFALL) < 1.5 || metersFromMiddle(end) > MAP_RADIUS + 12;
}

/** The ends of the brooks that are not in a sea, in a lagoon or in the mud of a marsh. */
function looseEnds({ brooks, pools, dark }: LandGround): GroundPoint[] {
  return brooks
    .flatMap(({ points }) => [...points.slice(0, 1), ...points.slice(-1)])
    .filter(({ x, z }) => distanceToAreas([...pools, ...dark], x, z) > 0)
    .filter((end) => !comesFromOutside(end));
}

test("no brook begins or ends in the middle of nothing", () => {
  expect(GROUNDS.flatMap(looseEnds)).toEqual([]);
});

test("the waterfall comes out of the rock and falls into water", () => {
  const { x, z, heading } = WATERFALL;
  const cliff = LANDMARKS.ledge.places.filter((ledge) => metersBetween(ledge, WATERFALL) < 6);
  const behind = cliff.filter(
    (ledge) => (ledge.x - x) * Math.sin(heading) + (ledge.z - z) * Math.cos(heading) < -1.5,
  );

  expect(behind.length).toBeGreaterThanOrEqual(3);
  expect(terrainAt(x + Math.sin(heading), z + Math.cos(heading)).water).toBeLessThan(-0.5);
});

test("the brook runs to the south under the wheel of the mill", () => {
  expect(currentAt(MILL.x + 2.9, MILL.z).z).toBeGreaterThan(0.6);
});

test("every floor of planks has water under it", () => {
  const dry = Object.values(LANDS)
    .flatMap(({ decks }) => decks)
    .filter(({ from, to }) =>
      spacedPoints([from, to], 0.3).every(({ x, z }) => terrainAt(x, z).water > 0),
    );

  expect(dry).toEqual([]);
});

test("the water of a brook runs from where it is born to where it ends", () => {
  for (const { points } of BROOKS) {
    const steps = spacedPoints(points, 1);
    const forward = steps.slice(1).map((step, index) => {
      const { x, z } = currentAt(step.x, step.z);
      const [before = step] = steps.slice(index);

      return x * (step.x - before.x) + z * (step.z - before.z);
    });

    expect(Math.min(...forward)).toBeGreaterThan(0.5);
  }
});

test("the water never stops on its way from the waterfall to the forest", () => {
  const way = [
    ...BROOKS.slice(0, 1).flatMap(({ points }) => points),
    PLACES.marsh,
    ...BROOKS.slice(1).flatMap(({ points }) => points),
  ];
  const dry = spacedPoints(way, 0.4).filter(({ x, z }) => terrainAt(x, z).water > 0);

  expect(dry).toEqual([]);
});

test("the water does not run in the middle of the lagoon nor on dry land", () => {
  expect(currentAt(-31, 6)).toEqual({ x: 0, z: 0 });
  expect(currentAt(PLACES.ranch.x, PLACES.ranch.z)).toEqual({ x: 0, z: 0 });
});
