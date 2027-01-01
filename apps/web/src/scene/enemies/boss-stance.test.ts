import { expect, test } from "bun:test";

import { BOSSES, ENEMIES } from "@nelcota/game";

import { catchBreath, fallDefeated, guard, lieBellyUp, walkAsBoss } from "./boss-stance";
import { type Stance, STANDING } from "./pose";

const MOMENTS = Array.from({ length: 121 }, (_, picture) => picture / 60);

/** The biggest change between two pictures, in meters or radians. */
function biggestJump(show: (seconds: number) => Stance): number {
  const parts = ["lift", "stretch", "tilt", "sway", "bow", "look", "steps"] as const;
  const stances = MOMENTS.map((moment) => show(moment));
  const jumps = stances
    .slice(1)
    .flatMap((stance, before) =>
      parts.map((part) => Math.abs(stance[part] - (stances[before]?.[part] ?? 0))),
    );

  return Math.max(...jumps);
}

test.each(BOSSES)("the %s walks without a jump between two pictures", (kind) => {
  expect(biggestJump((time) => walkAsBoss(kind, time * ENEMIES[kind].speed))).toBeLessThan(0.2);
});

test("a boss at peace, tired or defeated moves without a jump", () => {
  expect(biggestJump((time) => guard(1, time))).toBeLessThan(0.05);
  expect(biggestJump((time) => catchBreath(time, time))).toBeLessThan(0.1);
  expect(biggestJump((time) => fallDefeated("kingCashew", time / 2))).toBeLessThan(0.2);
});

test("who is tired bends, and who rests does not", () => {
  expect(catchBreath(1, 1).bow).toBeGreaterThan(0.15);
  expect(guard(0, 1).bow).toBe(STANDING.bow);
});

test("who was defeated lies on the back and then goes away", () => {
  const lying = fallDefeated("kingCashew", 0.7);

  expect(lying.tilt).toBeLessThan(-1.3);
  expect(lying.lift).toBeGreaterThan(0.2);
  expect(lying.size).toBe(1);
  expect(fallDefeated("kingCashew", 1).size).toBe(0);
});

test("the muddy one lies on its back in the middle of the rest, and is on its feet at both ends", () => {
  const poseAt = (lying: number) => lieBellyUp("mudCashew", { lying, seconds: 4 }, lying);

  expect(poseAt(2).tilt).toBeLessThan(-1.3);
  expect(poseAt(0).tilt).toBeCloseTo(0);
  expect(poseAt(4).tilt).toBeCloseTo(0);
  expect(biggestJump((time) => poseAt(time * 2))).toBeLessThan(0.45);
});
