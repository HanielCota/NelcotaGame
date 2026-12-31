import { expect, test } from "bun:test";

import { CALM_STORM } from "@nelcota/game";

import { moveOf } from "./moves";

const STILL = {
  hero: "leafSwordsman",
  x: 0,
  z: 0,
  heading: 0,
  speed: 0,
  ailment: null,
  ailmentSeconds: 0,
} as const;

function moveIn(isStorm: boolean): string | undefined {
  const action = { kind: "leafControl", steps: 0, target: { x: 0, z: 5 }, isStorm } as const;

  return moveOf({ ...STILL, action, actionSeconds: 1 })?.move;
}

test("he points with the katana, and with the open hand in the garden, where it fell", () => {
  expect(moveIn(false)).toBe("leafControl");
  expect(moveIn(true)).toBe("imperialStorm");
});

const RAIZEN = { ...STILL, hero: "stormRunner", storm: CALM_STORM } as const;

test("an execution cuts to one side and then to the other, for each foe", () => {
  const action = {
    kind: "stormExecution",
    steps: 0,
    foes: ["one", "two", "three"],
    isMassacre: false,
  } as const;
  const moves = [0.05, 0.13, 0.25, 0.37, 0.6].map(
    (actionSeconds) => moveOf({ ...RAIZEN, action, actionSeconds })?.move,
  );

  expect(moves).toEqual(["flashRight", "flashRight", "flashLeft", "flashRight", "flashRight"]);
});

test("the supreme form gives other gestures to the same skills", () => {
  const ascended = { ...RAIZEN, storm: { ...CALM_STORM, ascendedSteps: 60 } };
  const action = { kind: "daggerThrow", steps: 0 } as const;

  expect(moveOf({ ...RAIZEN, action, actionSeconds: 0 })?.move).toBe("daggerThrow");
  expect(moveOf({ ...ascended, action, actionSeconds: 0 })?.move).toBe("daggerFan");
});
