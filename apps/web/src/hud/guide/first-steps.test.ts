import { expect, test } from "bun:test";

import type { MatchEvent } from "@nelcota/game";

import { findCurrentStep, findLearned, STEPS } from "./first-steps";

const STILL = { isWalking: false, isSprinting: false, isAtRanch: true, events: [] };
const HERE = { x: 0, z: 0 };

function started(who: string, move: "dodge" | "swing" | "dash"): MatchEvent {
  return { kind: "started", who, move, ...HERE };
}

test("who only stands at the ranch learned nothing", () => {
  expect(findLearned(STILL, "me")).toEqual([]);
  expect(findCurrentStep(STEPS, new Set())).toBe("walk");
});

test("walking does not teach how to sprint", () => {
  expect(findLearned({ ...STILL, isWalking: true }, "me")).toEqual(["walk"]);
  expect(findLearned({ ...STILL, isWalking: true, isSprinting: true }, "me")).toEqual([
    "walk",
    "sprint",
  ]);
  expect(findCurrentStep(STEPS, new Set(["walk"]))).toBe("sprint");
});

test("each move teaches its own step, and swinging at the air teaches none", () => {
  const events = [started("me", "dodge"), started("me", "dash"), started("me", "swing")];

  expect(findLearned({ ...STILL, events }, "me")).toEqual(["dodge", "special"]);
});

test("a blow that arrives teaches how to hit", () => {
  const hit: MatchEvent = {
    kind: "hit",
    who: "me",
    strike: "swing",
    foe: "dummy-0",
    damage: 8,
    from: HERE,
    ...HERE,
  };

  expect(findLearned({ ...STILL, events: [hit] }, "me")).toEqual(["hit"]);
});

test("what a friend does teaches nothing to the person of the page", () => {
  expect(findLearned({ ...STILL, events: [started("player-2", "dodge")] }, "me")).toEqual([]);
});

test("steps learned out of order are not asked again, and in the end nothing is missing", () => {
  expect(findCurrentStep(STEPS, new Set(["walk", "dodge", "leave"]))).toBe("sprint");
  expect(findCurrentStep(STEPS, new Set(["walk", "sprint", "hit", "dodge"]))).toBe("parry");
  expect(findCurrentStep(STEPS, new Set(STEPS))).toBeNull();
});
