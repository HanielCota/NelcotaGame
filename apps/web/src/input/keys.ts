import type { Want } from "@nelcota/game";

import type { Presses } from "./presses";
import { limitWalk, type Walk } from "./walk";

const WALK_KEYS = new Map<string, Walk>([
  ["KeyW", { right: 0, down: -1 }],
  ["ArrowUp", { right: 0, down: -1 }],
  ["KeyS", { right: 0, down: 1 }],
  ["ArrowDown", { right: 0, down: 1 }],
  ["KeyA", { right: -1, down: 0 }],
  ["ArrowLeft", { right: -1, down: 0 }],
  ["KeyD", { right: 1, down: 0 }],
  ["ArrowRight", { right: 1, down: 0 }],
]);

const ACTION_KEYS = new Map<string, Want>([
  ["Space", "dodge"],
  ["KeyK", "dodge"],
  ["KeyJ", "swing"],
  ["Enter", "swing"],
  ["KeyL", "whirlwind"],
  ["KeyQ", "dash"],
  ["KeyR", "skySword"],
  ["KeyE", "parry"],
  ["KeyF", "drink"],
]);

const SPRINT_KEYS = ["ShiftLeft", "ShiftRight"];

/** Who uses these plays with both hands on the keyboard, and the mouse points at nothing. */
const KEYS_WITHOUT_MOUSE = new Set(["KeyJ", "Enter", "KeyL"]);

/** They also press what has the focus of the page. */
const PRESSING_KEYS = new Set(["Space", "Enter"]);

function isForThePage(code: string): boolean {
  if (document.querySelector("dialog:modal") !== null) {
    return true;
  }

  return (
    PRESSING_KEYS.has(code) &&
    document.activeElement?.matches("a:focus-visible, button:focus-visible") === true
  );
}

/** Lets go of a skill without using it, closes what is open or, without either, opens the menu. */
const MENU_KEY = "Escape";

function leaveOrOpenMenu(event: KeyboardEvent, presses: Presses, onMenu: () => void): void {
  if (event.repeat) {
    event.preventDefault(); // or a held key would open and close the menu again and again

    return;
  }

  const wasAiming = presses.cancelAim();

  // The browser closes these by itself, with the same key.
  if (wasAiming || document.querySelector("dialog:modal, :popover-open") !== null) {
    return;
  }

  event.preventDefault(); // or the same press would close the menu that it opens
  onMenu();
}

/** Opens the whole map, and closes it. */
const MAP_KEY = "KeyM";

/** Locks the aim, for who has no middle button. */
const LOCK_KEY = "KeyT";

interface KeyActions {
  /** Somebody plays without the mouse. */
  onKeysAlone: () => void;
  onMenu: () => void;
  onMap: () => void;
  onLock: () => void;
}

/** What the keys that are held say. */
interface Keys {
  readWalk: () => Walk;
  isSprinting: () => boolean;
}

/** Two keys at once walk to the side between them. */
function walkWith(held: ReadonlySet<string>): Walk {
  const pressed = [...held].map((code) => WALK_KEYS.get(code)).filter((walk) => walk !== undefined);

  return limitWalk({
    right: pressed.reduce((sum, walk) => sum + walk.right, 0),
    down: pressed.reduce((sum, walk) => sum + walk.down, 0),
  });
}

/** Reads the direction of the keys that are held, and what each key asks for. */
export function listenToKeys(
  presses: Presses,
  { onKeysAlone, onMenu, onMap, onLock }: KeyActions,
): Keys {
  const held = new Set<string>();
  /** They happen once for each press, and are not a move. */
  const onceKeys = new Map([
    [MAP_KEY, onMap],
    [LOCK_KEY, onLock],
  ]);

  function act(event: KeyboardEvent): void {
    const { code, repeat } = event;
    const want = ACTION_KEYS.get(code);

    if (want === undefined) {
      return;
    }

    if (isForThePage(code)) {
      if (repeat && PRESSING_KEYS.has(code)) {
        event.preventDefault(); // who holds the attack does not press a window that just opened
      }

      return;
    }

    if (PRESSING_KEYS.has(code)) {
      event.preventDefault(); // or it would press the last link that the mouse clicked
    }

    if (repeat) {
      return;
    }

    if (KEYS_WITHOUT_MOUSE.has(code)) {
      onKeysAlone();
    }

    presses.hold(want, code);
  }

  window.addEventListener("keydown", (event) => {
    // With these, the key is a shortcut of the browser.
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    if (event.code === MENU_KEY) {
      leaveOrOpenMenu(event, presses, onMenu);
    }

    if (!event.repeat && !isForThePage(event.code)) {
      onceKeys.get(event.code)?.();
    }

    held.add(event.code);
    act(event);
  });
  window.addEventListener("keyup", ({ code }) => {
    held.delete(code);
    presses.release(code);
  });
  window.addEventListener("blur", () => {
    held.clear();
    presses.cancelAll();
  });

  return {
    readWalk: () => walkWith(held),
    isSprinting: () => SPRINT_KEYS.some((code) => held.has(code)),
  };
}
