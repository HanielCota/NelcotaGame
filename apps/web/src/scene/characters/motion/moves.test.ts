import { expect, test } from "bun:test";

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
