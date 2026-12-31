import { expect, test } from "bun:test";

import { currentAt, distanceToDeck, PIER, terrainAt } from "@nelcota/game";

import { metersToShore } from "../water/water-level";
import { placeLilyPads } from "./lilies";

const pads = placeLilyPads();

test("the lagoon has many pads, big and small, and flowers of both colors", () => {
  const sizes = pads.map(({ radius }) => radius);
  const flowers = new Set(pads.map(({ flower }) => flower));

  expect(pads.length).toBeGreaterThan(25);
  expect(Math.max(...sizes)).toBeGreaterThan(Math.min(...sizes) * 2);
  expect(flowers).toEqual(new Set(["white", "pink", null]));
});

test("no pad is over another one", () => {
  const gaps = pads.flatMap((pad, index) =>
    pads
      .slice(index + 1)
      .map((other) => Math.hypot(pad.x - other.x, pad.z - other.z) - pad.radius - other.radius),
  );

  expect(Math.min(...gaps)).toBeGreaterThan(0.1);
});

test("every pad is whole in the water, away from the sand and from the pier", () => {
  for (const { x, z, radius } of pads) {
    expect(metersToShore(terrainAt(x, z))).toBeLessThan(-radius);
    expect(distanceToDeck(PIER, { x, z })).toBeGreaterThan(radius);
  }
});

test("no pad stays where the brook runs through the lagoon", () => {
  const running = pads.filter(({ x, z }) => {
    const current = currentAt(x, z);

    return Math.hypot(current.x, current.z) > 0.5;
  });

  expect(running).toEqual([]);
});
