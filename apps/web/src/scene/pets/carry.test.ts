import { describe, expect, test } from "bun:test";

import { HAUL, metersBetween } from "@nelcota/game";

import { carryingBird, carryingCat, type CarryPlace, type TakenBody } from "./carry";

const MOMENTS = Array.from({ length: 200 }, (_, index) => (index / 200) * HAUL.seconds);

function bodyAt(seconds: number): TakenBody {
  return { id: "ana", x: 3, z: -4, heading: 0.7, seconds };
}

/** Everybody who carries, at one moment. */
function petsAt(seconds: number): CarryPlace[] {
  const body = bodyAt(seconds);

  return [carryingCat(body, "black"), carryingCat(body, "tuxedo"), carryingBird(body)];
}

test("they appear and go away little by little, and are whole while they pull", () => {
  expect(petsAt(0).map(({ size }) => size)).toEqual([0, 0, 0]);
  expect(petsAt(HAUL.seconds).map(({ size }) => size)).toEqual([0, 0, 0]);
  expect(petsAt(HAUL.dragsAt).map(({ size }) => size)).toEqual([1, 1, 1]);
  expect(petsAt(HAUL.laysAt).map(({ size }) => size)).toEqual([1, 1, 1]);
});

describe("while the body moves", () => {
  test("each cat holds one side of it, and looks at it", () => {
    const body = bodyAt((HAUL.dragsAt + HAUL.laysAt) / 2);
    const cats = [carryingCat(body, "black"), carryingCat(body, "tuxedo")] as const;

    for (const cat of cats) {
      expect(metersBetween(cat, body)).toBeWithin(1, 1.7);
      expect(Math.cos(cat.heading - body.heading)).toBeCloseTo(-1);
    }

    expect(metersBetween(...cats)).toBeGreaterThan(0.6);
  });
});

test("the cats never run through each other", () => {
  const gaps = MOMENTS.map((seconds) =>
    metersBetween(carryingCat(bodyAt(seconds), "black"), carryingCat(bodyAt(seconds), "tuxedo")),
  );

  expect(Math.min(...gaps)).toBeGreaterThan(0.6);
});

test("after the body is beside the fire they run away from it, and not over the flames", () => {
  const { heading } = bodyAt(0);
  const fire = {
    x: bodyAt(0).x + Math.sin(heading - Math.PI / 2) * 2.3,
    z: bodyAt(0).z + Math.cos(heading - Math.PI / 2) * 2.3,
  };

  for (const seconds of MOMENTS.filter((moment) => moment >= HAUL.laysAt)) {
    for (const cat of ["black", "tuxedo"] as const) {
      expect(metersBetween(carryingCat(bodyAt(seconds), cat), fire)).toBeGreaterThan(1.8);
    }
  }
});
