import type { Want } from "@nelcota/game";

import type { Presses } from "./presses";

interface MouseButton {
  /** Its place in `event.buttons`, which holds all of them at once. */
  place: number;
  want: Want;
  holder: string;
}

const BUTTONS: readonly MouseButton[] = [
  { place: 1, want: "swing", holder: "mouse left" },
  { place: 2, want: "whirlwind", holder: "mouse right" },
];

/** The place of the middle button in `event.buttons`, and its number in `event.button`. */
const MIDDLE_PLACE = 4;
const MIDDLE_NUMBER = 1;

/**
 * The left button attacks while it is held, the right one aims the whirlwind and the middle one
 * locks the aim.
 */
export function listenToMouseButtons(
  box: HTMLElement,
  presses: Presses,
  onMiddle: () => void,
): void {
  let held = 0;

  function read({ buttons }: { buttons: number }): void {
    const started = buttons & ~held;
    const ended = held & ~buttons;

    held = buttons;

    if ((started & MIDDLE_PLACE) !== 0) {
      onMiddle();
    }

    for (const { place, want, holder } of BUTTONS) {
      if ((started & place) !== 0) {
        presses.hold(want, holder);
      }

      if ((ended & place) !== 0) {
        presses.release(holder);
      }
    }
  }

  /** Nobody let the buttons go: the window or the browser took them away. */
  function drop(): void {
    held = 0;

    for (const { holder } of BUTTONS) {
      presses.cancel(holder);
    }
  }

  // A second button of the same mouse arrives as a movement, and not as a press.
  for (const kind of ["pointerdown", "pointermove", "pointerup"] as const) {
    box.addEventListener(kind, (event) => {
      if (event.pointerType !== "mouse") {
        return;
      }

      if (kind === "pointerdown") {
        box.setPointerCapture(event.pointerId); // to know when it ends out of the window
      }

      if (kind === "pointermove" && held === 0) {
        return; // it came from outside, already pressed
      }

      read(event);
    });
  }

  box.addEventListener("pointercancel", drop);
  window.addEventListener("blur", drop);
  // Or the browser would start to scroll the page, and in some systems paste what was copied.
  box.addEventListener("mousedown", (event) => {
    if (event.button === MIDDLE_NUMBER) {
      event.preventDefault();
    }
  });
  box.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });
}
