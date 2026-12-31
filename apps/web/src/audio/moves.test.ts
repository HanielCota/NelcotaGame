import { expect, test } from "bun:test";

import { type Action, SHOTS } from "@nelcota/game";

import { MoveEar } from "./moves";

function swing(combo: 0 | 1 | 2): Action {
  return { kind: "swing", steps: 0, combo, meters: 1 };
}

test("a move is heard once, when it starts", () => {
  const ear = new MoveEar();

  expect(ear.hear({ action: { kind: "free" }, actionSeconds: 0 })).toBeNull();
  expect(ear.hear({ action: swing(0), actionSeconds: 0.01 })?.name).toBe("swing");
  expect(ear.hear({ action: swing(0), actionSeconds: 0.2 })).toBeNull();
});

test("the next cut of the combo is another move, and the last one is another sound", () => {
  const ear = new MoveEar();

  expect(ear.hear({ action: swing(1), actionSeconds: 0 })?.name).toBe("swing");
  expect(ear.hear({ action: swing(2), actionSeconds: 0 })?.name).toBe("swingSpin");
});

test("two rolls in a row are heard twice, and a small correction of the server is not a new one", () => {
  const ear = new MoveEar();
  const action: Action = { kind: "dodge", steps: 0 };

  expect(ear.hear({ action, actionSeconds: 0.02 })?.name).toBe("roll");
  expect(ear.hear({ action, actionSeconds: 0.3 })).toBeNull();
  expect(ear.hear({ action, actionSeconds: 0.25 })).toBeNull();
  expect(ear.hear({ action, actionSeconds: 0.01 })?.name).toBe("roll");
});

test("the bow sounds when the arrow leaves, and not when the hand moves", () => {
  const ear = new MoveEar();
  const action: Action = { kind: "shot", steps: 0, combo: 0 };

  expect(ear.hear({ action, actionSeconds: 0.06 })?.waitSeconds).toBeCloseTo(
    SHOTS[0].releasesAt - 0.06,
  );
});
