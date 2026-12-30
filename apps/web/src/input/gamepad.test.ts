import { afterEach, expect, spyOn, test } from "bun:test";

import { listenToGamepad } from "./gamepad";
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

  expect(listenToGamepad(new Presses(), () => {})()).toEqual({ right: 1, down: 0 });
});

test("a gamepad without a stick still walks with its cross", () => {
  const buttons = Array.from({ length: 16 }, (_, place) => ({ pressed: place === 14 }));

  answerGamepads(() => [{ mapping: "standard", axes: [], buttons }]);

  expect(listenToGamepad(new Presses(), () => {})()).toEqual({ right: -1, down: 0 });
});

test("the button over the left trigger opens a drink", () => {
  const buttons = Array.from({ length: 16 }, (_, place) => ({ pressed: place === 4 }));
  const presses = new Presses();

  answerGamepads(() => [{ mapping: "standard", axes: [], buttons }]);
  listenToGamepad(presses, () => {})();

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

  expect(listenToGamepad(new Presses(), () => {})()).toEqual(STOPPED);

  warn.mockRestore();
});
