import { expect, test } from "bun:test";

import { metersBetween, PAPER_OCEAN } from "@nelcota/game";

import { popsOf, type ShownOcean } from "./paper-sea";

function oceanAt(seconds: number): ShownOcean {
  return { id: "ocean-1", owner: "ana", x: 5, z: -3, steps: 0, seconds };
}

test("the small explosions stay on the sheets, and every page finds the same ones", () => {
  const pops = popsOf(oceanAt(4));

  expect(pops.length).toBeGreaterThan(0);
  expect(pops).toEqual(popsOf(oceanAt(4)));

  for (const pop of pops) {
    expect(metersBetween(pop, oceanAt(4))).toBeLessThan(PAPER_OCEAN.reach);
  }
});

test("nothing explodes before the sheets are open, or long after the last blast", () => {
  const { spreadsFor, blasts, secondsPerBlast } = PAPER_OCEAN;

  expect(popsOf(oceanAt(spreadsFor / 2))).toEqual([]);
  expect(popsOf(oceanAt(spreadsFor + blasts * secondsPerBlast + 1))).toEqual([]);
});
