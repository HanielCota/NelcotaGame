import type { HeroKind, Want } from "@nelcota/game";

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
  ["KeyG", "drink"],
  ["KeyV", "form"],
]);

/** The paper angel has more moves than the others, and they take the best places. */
const HERO_KEYS: Partial<Record<HeroKind, ReadonlyMap<string, Want>>> = {
  paperAngel: new Map([
    ["KeyF", "clones"],
    ["KeyC", "bomb"],
  ]),
};

/** What a key asks for, with this hero. */
function wantOf(code: string, hero: HeroKind | null): Want | undefined {
  const own = hero === null ? undefined : HERO_KEYS[hero]?.get(code);

  return own ?? ACTION_KEYS.get(code);
}

const SPRINT_KEYS = ["ShiftLeft", "ShiftRight"];

/** Who uses these plays with both hands on the keyboard, and the mouse points at nothing. */
const KEYS_WITHOUT_MOUSE = new Set(["KeyJ", "Enter", "KeyL"]);

/** They also press what has the focus of the page. */
const PRESSING_KEYS = new Set(["Space", "Enter"]);

/** Who writes, as in the chat, presses letters and not moves. */
function isWriting({ target }: KeyboardEvent): boolean {
  return target instanceof Element && target.matches(":read-write");
}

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

/** Open the field of the chat. The first one is of a move for who has too many. */
const CHAT_KEYS = ["KeyC", "KeyY"];

/** Locks the aim, for who has no middle button. */
const LOCK_KEY = "KeyT";

/** Each one picks the card in its place. */
const PICK_KEYS = [
  ["Digit1", "Numpad1"],
  ["Digit2", "Numpad2"],
  ["Digit3", "Numpad3"],
];

interface KeyActions {
  /** Somebody plays without the mouse. */
  onKeysAlone: () => void;
  onMenu: () => void;
  onMap: () => void;
  onChat: () => void;
  onLock: () => void;
  onPick: (place: number) => void;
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

/** What happens once for each press, and is not a move. */
function listOnceKeys({
  onMap,
  onChat,
  onLock,
  onPick,
}: KeyActions): ReadonlyMap<string, () => void> {
  const picks = PICK_KEYS.flatMap((codes, place) =>
    codes.map((code): [string, () => void] => [
      code,
      () => {
        onPick(place);
      },
    ]),
  );

  return new Map([
    [MAP_KEY, onMap],
    ...CHAT_KEYS.map((code): [string, () => void] => [code, onChat]),
    [LOCK_KEY, onLock],
    ...picks,
  ]);
}

/** Reads the direction of the keys that are held, and what each key asks for. */
export function listenToKeys(presses: Presses, actions: KeyActions): Keys {
  const { onKeysAlone, onMenu } = actions;
  const held = new Set<string>();
  const onceKeys = listOnceKeys(actions);

  function act(event: KeyboardEvent): void {
    const { code, repeat } = event;
    const want = wantOf(code, presses.hero);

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
    if (event.ctrlKey || event.metaKey || event.altKey || isWriting(event)) {
      return;
    }

    if (event.code === MENU_KEY) {
      leaveOrOpenMenu(event, presses, onMenu);
    }

    const isMove = wantOf(event.code, presses.hero) !== undefined;
    const doOnce = isMove ? undefined : onceKeys.get(event.code);

    if (doOnce !== undefined && !event.repeat && !isForThePage(event.code)) {
      event.preventDefault(); // or the field that it opens would get the letter
      doOnce();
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
