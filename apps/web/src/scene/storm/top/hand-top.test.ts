import { expect, test } from "bun:test";

import { CALM_STORM, stepsIn, type StormForm } from "@nelcota/game";

import type { Pose } from "../../characters/pose";
import { topOf } from "./hand-top";

const STILL: Pose = {
  hero: "stormRunner",
  x: 0,
  z: 0,
  heading: 0,
  speed: 0,
  action: { kind: "free" },
  actionSeconds: 0,
  ailment: null,
  ailmentSeconds: 0,
};

function heldFor(seconds: number, more: Partial<StormForm> = {}): Pose {
  return { ...STILL, storm: { ...CALM_STORM, topSteps: stepsIn(seconds), ...more } };
}

test("the hand is empty until he calls it", () => {
  expect(topOf(STILL).size).toBe(0);
  expect(topOf({ ...STILL, storm: CALM_STORM }).size).toBe(0);
});

test("the top gets bigger with each charge, and even more in the supreme form", () => {
  const sizes = [heldFor(0.2), heldFor(1.1), heldFor(2.1), heldFor(2.1, { ascendedSteps: 60 })].map(
    (pose) => topOf(pose).size,
  );

  expect(sizes).toEqual(sizes.toSorted((one, other) => one - other));
  expect(new Set(sizes).size).toBe(4);
});

test("it is gone after the blow", () => {
  const action = { kind: "thunderTop", steps: 0, from: STILL, stage: 2, isJumped: false } as const;

  expect(topOf({ ...STILL, storm: CALM_STORM, action, actionSeconds: 0.16 }).size).toBeGreaterThan(
    0.5,
  );
  expect(topOf({ ...STILL, storm: CALM_STORM, action, actionSeconds: 0.5 }).size).toBe(0);
});
