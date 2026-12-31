import { expect, test } from "bun:test";

import { SHEET_DANCE } from "@nelcota/game";

import { isDissolved } from "./paper-body";

const POSE = { hero: "paperAngel", x: 0, z: 0, heading: 0, speed: 0, ailment: null } as const;

function dancing(actionSeconds: number): boolean {
  return isDissolved({
    ...POSE,
    action: { kind: "sheetDance", steps: 0 },
    actionSeconds,
    ailmentSeconds: 0,
  });
}

test("the body is gone while he dances, and is back before the end", () => {
  expect([0, 1, SHEET_DANCE.seconds - 0.05].map(dancing)).toEqual([false, true, false]);
  expect(
    isDissolved({ ...POSE, action: { kind: "free" }, actionSeconds: 1, ailmentSeconds: 0 }),
  ).toBe(false);
});
