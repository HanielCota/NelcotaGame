import { expect, test } from "bun:test";

import { METEOR_CALL } from "@nelcota/game";

import { glowOf } from "./staff-light";

const CALL = { kind: "meteorCall", steps: 0, target: { x: 0, z: 0 } } as const;

test("the fire of the staff grows until the call, and then lets go a ring of light", () => {
  const before = glowOf({ action: CALL, actionSeconds: METEOR_CALL.callsAt - 0.01 });
  const after = glowOf({ action: CALL, actionSeconds: METEOR_CALL.callsAt + 0.1 });

  expect(glowOf({ action: CALL, actionSeconds: 0 })).toEqual({ charge: 0, burst: 1 });
  expect(before.charge).toBeGreaterThan(0.9);
  expect(before.burst).toBe(1);
  expect(after.burst).toBeWithin(0.1, 0.5);
  expect(after.charge).toBeLessThan(before.charge);
});

test("the fire is calm while she does nothing", () => {
  expect(glowOf({ action: { kind: "free" }, actionSeconds: 1 })).toEqual({ charge: 0, burst: 1 });
});
