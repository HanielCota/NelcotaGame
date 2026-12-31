import { expect, test } from "bun:test";

import { altarOf, landOf, metersBetween, pointAhead, RITUAL } from "@nelcota/game";

import { type Glance, glanceAt } from "./glance";

const altar = altarOf(1);
const { lastPerch } = landOf(1);

function glance(eyes: typeof altar, wakingSeconds: number | null): Glance {
  return glanceAt(eyes, { phase: 1, rite: { wakingSeconds } });
}

test("the eyes go to the great tree while the last boss wakes up, and come back for the fight", () => {
  const calm = { eyes: altar, widening: 0 };

  expect(glance(altar, null)).toEqual(calm);
  expect(glance(altar, 0)).toEqual(calm);
  expect(glance(altar, 2).widening).toBe(1);
  expect(metersBetween(glance(altar, 2).eyes, lastPerch)).toBeLessThan(
    metersBetween(altar, lastPerch) * 0.7,
  );
  expect(glance(altar, RITUAL.wakingSeconds + 3)).toEqual(calm);
});

test("who is far from the altar keeps the eyes on their own fight", () => {
  const far = pointAhead(altar, 0, 20);

  expect(glance(far, 2)).toEqual({ eyes: far, widening: 0 });
});
