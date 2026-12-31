import { expect, test } from "bun:test";

import { RUN_METERS_PER_SECOND, SPRINT_METERS_PER_SECOND } from "@nelcota/game";

import type { HeardBody } from "./cue";
import { createFootsteps } from "./footsteps";

const PICTURES_PER_SECOND = 60;

function stepsIn10Seconds(changed: Partial<HeardBody>): number {
  const hasStepped = createFootsteps();
  const body: HeardBody = {
    x: 0,
    z: 0,
    hero: "swordswoman",
    speed: RUN_METERS_PER_SECOND,
    action: { kind: "free" },
    actionSeconds: 0,
    ...changed,
  };

  return Array.from({ length: 10 * PICTURES_PER_SECOND }).filter(() =>
    hasStepped(body, 1 / PICTURES_PER_SECOND),
  ).length;
}

test("who sprints steps more often than who runs", () => {
  expect(stepsIn10Seconds({})).toBeGreaterThan(10);
  expect(stepsIn10Seconds({ speed: SPRINT_METERS_PER_SECOND })).toBeGreaterThan(
    stepsIn10Seconds({}),
  );
});

test("who stands still or rolls makes no steps", () => {
  expect(stepsIn10Seconds({ speed: 0 })).toBe(0);
  expect(stepsIn10Seconds({ action: { kind: "dodge", steps: 0 } })).toBe(0);
});

test("who floats makes no steps", () => {
  expect(stepsIn10Seconds({ hero: "gravityMage" })).toBe(0);
});
