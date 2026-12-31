import type { HeroKind, Want } from "@nelcota/game";

import type { Picks } from "./picks";
import type { Presses } from "./presses";
import { ignoreTremble, limitWalk, STOPPED, type Walk } from "./walk";

/** Places of the buttons in every gamepad that the browser calls "standard". */
const ACTION_BUTTONS = [
  [0, "dodge"], // the bottom one
  [2, "swing"], // the left one
  [3, "whirlwind"], // the top one
  [1, "dash"], // the right one
  [5, "parry"], // over the right trigger
  [4, "drink"], // over the left trigger
  [7, "skySword"], // the right trigger
  [11, "form"], // the right stick, pressed
] as const satisfies [number, Want][];

/** The paper angel has more moves, so the drink goes to the button on the left of the middle. */
const HERO_BUTTONS: Partial<Record<HeroKind, readonly [number, Want][]>> = {
  paperAngel: [
    ...ACTION_BUTTONS.filter(([, want]) => want !== "drink"),
    [4, "bomb"], // over the left trigger
    [10, "clones"], // the left stick, pressed
    [8, "drink"],
  ],
};
/** The left trigger, held. */
const SPRINT_BUTTON = 6;
const CROSS = { up: 12, down: 13, left: 14, right: 15 };
/** While there is something to pick, the cross picks it instead of walking: the cards are one over the other. */
const PICKS = [[CROSS.up], [CROSS.left, CROSS.right], [CROSS.down]];
const TREMBLE = 0.18;

/** Some browsers hide the gamepads from a page without https, and a page around this may forbid them. */
function canReadGamepads(): boolean {
  try {
    navigator.getGamepads();

    return true;
  } catch (error) {
    console.warn("This page cannot read the gamepads.", error);

    return false;
  }
}

export interface Gamepad {
  /** Has to be called in every frame: a browser never tells when a button changes. */
  readonly readWalk: () => Walk;
  /** As it was in the last reading of the walk. */
  readonly isSprinting: () => boolean;
}

/** Reads the first gamepad that is on, by its left stick or by its cross. */
export function listenToGamepad(presses: Presses, picks: Picks, onPress: () => void): Gamepad {
  const held = new Set<Want>();
  let isSprinting = false;

  if (!canReadGamepads()) {
    return { readWalk: () => STOPPED, isSprinting: () => false };
  }

  function readButton(want: Want, isPressed: boolean): void {
    const holder = `gamepad ${want}`;

    if (!isPressed) {
      held.delete(want);
      presses.release(holder);

      return;
    }

    if (held.has(want)) {
      return;
    }

    held.add(want);
    onPress();

    presses.hold(want, holder);
  }

  function readButtons(buttons: readonly GamepadButton[]): void {
    const { hero } = presses;

    for (const [place, want] of (hero === null ? undefined : HERO_BUTTONS[hero]) ??
      ACTION_BUTTONS) {
      readButton(want, buttons[place]?.pressed ?? false);
    }

    isSprinting = buttons[SPRINT_BUTTON]?.pressed ?? false;
  }

  function readWalk(): Walk {
    const gamepad = navigator.getGamepads().find((pad) => pad?.mapping === "standard");
    const buttons = gamepad?.buttons ?? [];

    readButtons(buttons);

    if (gamepad == null) {
      return STOPPED;
    }

    const cross = (name: keyof typeof CROSS): number =>
      Number(buttons[CROSS[name]]?.pressed ?? false); // not every gamepad has a cross
    const [right = 0, down = 0] = gamepad.axes;
    const stick = ignoreTremble({ right, down }, TREMBLE);

    if (
      picks.readCross(
        PICKS.flatMap((places, card) =>
          places.some((at) => buttons[at]?.pressed === true) ? [card] : [],
        ),
      )
    ) {
      return stick;
    }

    return limitWalk({
      right: stick.right + cross("right") - cross("left"),
      down: stick.down + cross("down") - cross("up"),
    });
  }

  return { readWalk, isSprinting: () => isSprinting };
}
