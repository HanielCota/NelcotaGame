import type { Want } from "@nelcota/game";

import type { Presses } from "../presses";

/** The browser keeps sending a finger to the button where it started, wherever it goes. */
function hasSlidOut(button: HTMLElement, { pointerType, clientX, clientY }: PointerEvent): boolean {
  return pointerType === "touch" && !button.contains(document.elementFromPoint(clientX, clientY));
}

/** Connects the buttons of the page, for fingers, for the mouse and for the keyboard. */
export function listenToButtons(
  buttons: Record<Want, HTMLElement>,
  presses: Presses,
  onPress: () => void,
): void {
  function connect(want: Want, button: HTMLElement): void {
    const holder = `button ${want}`;

    // On the way down, because a finger that is already walking makes the browser drop the click.
    button.addEventListener("pointerdown", () => {
      onPress();
      presses.hold(want, holder);
    });
    button.addEventListener("pointerup", (event) => {
      if (hasSlidOut(button, event)) {
        presses.cancel(holder);

        return;
      }

      presses.release(holder);
    });

    // Whoever slides out of the button gave up on the skill.
    for (const end of ["pointercancel", "pointerleave"] as const) {
      button.addEventListener(end, () => {
        presses.cancel(holder);
        presses.pointAt(null);
      });
    }

    button.addEventListener("pointerenter", ({ pointerType }) => {
      if (pointerType === "mouse") {
        presses.pointAt(want);
      }
    });

    // The mouse does not take the focus from the game, or the next Space would press this again.
    button.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
    });
    button.addEventListener("click", ({ detail }) => {
      // No pointer made this click: it came from the keyboard or from a screen reader.
      if (detail === 0) {
        onPress();
        presses.press(want);
      }
    });
  }

  connect("swing", buttons.swing);
  connect("dodge", buttons.dodge);
  connect("whirlwind", buttons.whirlwind);
  connect("dash", buttons.dash);
  connect("skySword", buttons.skySword);
  connect("parry", buttons.parry);
  connect("drink", buttons.drink);
  connect("form", buttons.form);
  connect("clones", buttons.clones);
  connect("bomb", buttons.bomb);
}

/** A button that stays on until the next touch, because no finger is left to hold it. */
export function listenToSwitch(button: HTMLElement): { isOn: () => boolean; turnOff: () => void } {
  let isOn = false;

  function turn(next: boolean): void {
    isOn = next;
    button.setAttribute("aria-pressed", String(next));
  }

  // On the way down, because a finger that is already walking makes the browser drop the click.
  button.addEventListener("pointerdown", () => {
    turn(!isOn);
  });
  button.addEventListener("click", ({ detail }) => {
    // No pointer made this click: it came from the keyboard or from a screen reader.
    if (detail === 0) {
      turn(!isOn);
    }
  });
  button.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });

  return {
    isOn: () => isOn,
    turnOff() {
      turn(false);
    },
  };
}
