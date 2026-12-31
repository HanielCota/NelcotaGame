import { afterEach, expect, spyOn, test } from "bun:test";

import { listenToGamepad } from "./gamepad";
import { Picks } from "./picks";
import { Presses } from "./presses";
import { STOPPED } from "./walk";

/** Puts in the browser what it answers about the gamepads. Without an answer, it has no function. */
function answerGamepads(getGamepads?: () => unknown[]): void {
  Object.defineProperty(navigator, "getGamepads", { value: getGamepads, configurable: true });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "getGamepads");
});

test("a gamepad without a cross still walks with its stick", () => {
  answerGamepads(() => [null, { mapping: "standard", axes: [1, 0], buttons: [] }]);

  expect(listenToGamepad(new Presses(), new Picks(), () => {}).readWalk()).toEqual({
    right: 1,
    down: 0,
  });
});

test("a gamepad without a stick still walks with its cross", () => {
  const buttons = Array.from({ length: 16 }, (_, place) => ({ pressed: place === 14 }));

  answerGamepads(() => [{ mapping: "standard", axes: [], buttons }]);

  expect(listenToGamepad(new Presses(), new Picks(), () => {}).readWalk()).toEqual({
    right: -1,
    down: 0,
  });
});

test("who holds the left trigger sprints until they let it go", () => {
  const buttons = Array.from({ length: 16 }, (_, place) => ({ pressed: place === 6 }));

  answerGamepads(() => [{ mapping: "standard", axes: [1, 0], buttons }]);

  const gamepad = listenToGamepad(new Presses(), new Picks(), () => {});

  gamepad.readWalk();
  expect(gamepad.isSprinting()).toBe(true);

  answerGamepads(() => [{ mapping: "standard", axes: [1, 0], buttons: [] }]);
  gamepad.readWalk();
  expect(gamepad.isSprinting()).toBe(false);
});

test("the button over the left trigger opens a drink", () => {
  const buttons = Array.from({ length: 16 }, (_, place) => ({ pressed: place === 4 }));
  const presses = new Presses();

  answerGamepads(() => [{ mapping: "standard", axes: [], buttons }]);
  listenToGamepad(presses, new Picks(), () => {}).readWalk();

  expect(presses.take()).toEqual(["drink"]);
});

test.each([
  ["has no gamepads", undefined],
  [
    "forbids them",
    () => {
      throw new DOMException("Blocked", "SecurityError");
    },
  ],
])("the game goes on in a page that %s", (_, getGamepads) => {
  const warn = spyOn(console, "warn").mockImplementation(() => {});

  answerGamepads(getGamepads);

  expect(listenToGamepad(new Presses(), new Picks(), () => {}).readWalk()).toEqual(STOPPED);

  warn.mockRestore();
});

test.each([
  ["up", 12, 0],
  ["left", 14, 1],
  ["right", 15, 1],
  ["down", 13, 2],
])("the cross to %s picks its card instead of walking while there are cards", (_side, at, card) => {
  const buttons = Array.from({ length: 16 }, (_, place) => ({ pressed: place === at }));
  const picks = new Picks();

  answerGamepads(() => [{ mapping: "standard", axes: [], buttons }]);
  picks.take(true);

  expect(listenToGamepad(new Presses(), picks, () => {}).readWalk()).toEqual(STOPPED);
  expect(picks.take(false)).toBe(card);
});
