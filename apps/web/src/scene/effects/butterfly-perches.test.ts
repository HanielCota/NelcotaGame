import { expect, test } from "bun:test";

import {
  distanceToArea,
  metersBetween,
  STONE_CIRCLE,
  type SunflowerKind,
  SUNFLOWERS,
} from "@nelcota/game";

import { growFlowers } from "../plants/flowers";
import { choosePerches } from "./butterfly-perches";

const LEAVES_METERS = 0.6;
const OPEN = new Set<SunflowerKind>(["proud", "twins"]);

const perches = choosePerches(SUNFLOWERS, growFlowers());

function hasButterfly(sunflower: (typeof SUNFLOWERS)[number]): boolean {
  return perches.some((perch) => metersBetween(perch, sunflower) < LEAVES_METERS);
}

test("a butterfly lives on each open sunflower, and none on a bud or on one that looks down", () => {
  const open = SUNFLOWERS.filter(({ kind }) => OPEN.has(kind));
  const closed = SUNFLOWERS.filter(({ kind }) => !OPEN.has(kind));

  expect(open.length).toBeGreaterThan(0);
  expect(open.every(hasButterfly)).toBe(true);
  expect(closed.some(hasButterfly)).toBe(false);
});

test("no butterfly lives where the last fight needs a clean view", () => {
  const inTheWay = perches.filter(({ x, z }) => distanceToArea(STONE_CIRCLE, x, z) < 3);

  expect(inTheWay).toEqual([]);
});
