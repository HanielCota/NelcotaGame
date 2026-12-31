import { expect, test } from "bun:test";

import type { Player } from "@nelcota/game";

import { isFloating, liftOf } from "./pose";

const FREE = { kind: "free" } as const;
const BODY = { floor: { x: 0, z: 0 }, torn: 0, rebuildWait: 0, oceanSteps: 0 };

function paperIn(flight: "grounded" | "flying" | "landing"): NonNullable<Player["paper"]> {
  return { ...BODY, flight };
}

test("only who has the wings open is over the heads of the enemies, until the feet find a floor", () => {
  const usual = liftOf({ paper: null, action: FREE });
  const [grounded, flying, landing] = (["grounded", "flying", "landing"] as const).map((flight) =>
    liftOf({ paper: paperIn(flight), action: FREE }),
  );

  expect([usual, grounded]).toEqual([0, 0]);
  expect(flying).toBeGreaterThan(1);
  expect(landing).toBe(flying);
  expect(isFloating({ paper: paperIn("grounded") })).toBe(false);
  expect(isFloating({ paper: paperIn("flying") })).toBe(true);
});

test("who calls the ocean rises without the wings of the flight", () => {
  const calling = { paper: paperIn("grounded"), action: { kind: "oceanCall", steps: 60 } } as const;

  expect(liftOf(calling)).toBeGreaterThan(0);
});
