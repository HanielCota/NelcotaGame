import { expect, test } from "bun:test";

import { groundHeightAt, LANDS } from "@nelcota/game";

import { heightField, POINTS_PER_METER } from "../../terrain/height-field";
import { createGroundStrip } from "./ground-cloth";

test("the projection keeps the same grid while aiming, turning and placing a circle", () => {
  const strip = createGroundStrip(34, 16);
  const points = strip.shape.getAttribute("position");
  const original = points.array.slice();
  const from = { x: 1.7, z: -15.4 };

  expect(points.count).toBe(595);
  expect(strip.shape.index?.count).toBe(34 * 16 * 6);
  expect(points.getX(0)).toBe(0);
  expect(points.getY(0)).toBe(-1);
  expect(points.getX(594)).toBe(1);
  expect(points.getY(594)).toBe(1);
  strip.lay(from, { x: 4.7, z: -11.4 }, 1.3);
  expect(strip.length.value).toBeCloseTo(5);
  strip.lay(from, from, 2, 2);
  expect(strip.length.value).toBe(0);
  expect(strip.shape.getAttribute("position")).toBe(points);
  expect(points.array).toEqual(original);
});

test("the height texture covers the banks, marsh and riverbed without baking in the bridge", () => {
  const field = heightField();
  const samples = field.map.image.data;
  for (const [x, z] of [
    [1.7, -15.4],
    [-24.5, -20],
    [-25, 6.6],
    [-32, 15.4],
    [0, 0],
  ] as const) {
    const row = Math.round(z * POINTS_PER_METER) - field.top;
    const column = Math.round(x * POINTS_PER_METER) - field.left;
    expect(samples?.[row * field.width + column]).toBeCloseTo(groundHeightAt(x, z), 6);
    expect(field.at(x, z)).toBeCloseTo(groundHeightAt(x, z), 6);
  }

  expect(field.at(55, 45)).toBe(0);
});

test.each([
  ["beach", 0, -48],
  ["backlands", 26, 22],
] as const)("the height texture follows the water in %s", (name, localX, localZ) => {
  const { middle } = LANDS[name];
  const x = middle.x + localX;
  const z = middle.z + localZ;
  const field = heightField(name);
  const expected = groundHeightAt(x, z);

  expect(expected).toBeLessThan(0);
  expect(field.at(x, z)).toBeCloseTo(expected, 6);
  expect(heightField(name)).toBe(field);
  expect(field.at(0, 0)).toBe(0);
});
