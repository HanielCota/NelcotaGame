import { expect, test } from "bun:test";

import { WANTS } from "@nelcota/game";

import { ACTIONS } from "./bindings";

test("each command has its own keys and standard gamepad button", () => {
  const keys = ACTIONS.flatMap(({ keys }) => keys);

  expect(ACTIONS.map(({ want }) => want).toSorted()).toEqual(WANTS.toSorted());
  expect(new Set(keys).size).toBe(keys.length);
  expect(new Set(ACTIONS.map(({ pad }) => pad)).size).toBe(WANTS.length);
  expect(ACTIONS.map(({ mouse }) => mouse).filter((mouse) => mouse !== undefined)).toEqual([1, 2]);
});
