import { expect, test } from "bun:test";

import { disc, distanceToAreas } from "../geometry/shapes";
import { COVERED } from "./landmarks";
import { scatter, type Spot } from "./scatter";

const within = disc(0, 0, 60);

test("every player sees the plants in the same places", () => {
  const plan = { squareMeters: 3, key: 1, within, accept: ({ chance }: Spot) => chance < 0.5 };
  const plants = scatter(plan);

  expect(plants.length).toBeGreaterThan(100);
  expect(scatter(plan)).toEqual(plants);
});

test("a plant knows when something already stands in its place", () => {
  for (const { x, z, built } of scatter({ squareMeters: 2, key: 1, within, accept: () => true })) {
    expect(built).toBeLessThanOrEqual(distanceToAreas(COVERED, x, z));
  }
});
