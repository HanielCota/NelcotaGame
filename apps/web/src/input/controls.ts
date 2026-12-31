import type { AimedSkill, HeroKind, Want } from "@nelcota/game";

import { listenToGamepad } from "./gamepad";
import { listenToKeys } from "./keys";
import { listenToMouse, type MouseSpot } from "./mouse";
import { listenToMouseButtons } from "./mouse-buttons";
import { Picks } from "./picks";
import { Presses } from "./presses";
import { listenToStick } from "./touch/stick";
import { listenToButtons, listenToSwitch } from "./touch/touch-buttons";
import { lengthOf, STOPPED, type Walk } from "./walk";
import { listenToZoom } from "./zoom";

/** The parts of the page that a person touches to play. */
export interface ControlParts {
  /** The whole game, which receives the mouse and the fingers. */
  box: HTMLElement;
  /** The drawing of the stick. */
  stick: HTMLElement;
  findButton: (want: Want) => HTMLElement;
  /** Opens and closes the wings of who has them, for who has no key to hold. */
  wings: HTMLElement;
  /** Esc was pressed, with nothing else for it to close. */
  onMenu: () => void;
  /** The key of the whole map was pressed. */
  onMap: () => void;
  /** The key of the chat was pressed. */
  onChat: () => void;
}

/** What the person wants, whatever they hold: keys, mouse, fingers or a gamepad. */
export interface Controls {
  readWalk: () => Walk;
  /** If who walks asks to go faster. */
  isSprinting: () => boolean;
  /** The buttons work as this hero needs. */
  playWith: (hero: HeroKind) => void;
  /** Everything that was asked for since the last time. The attack repeats while it is held. */
  takeWants: () => Want[];
  /** The skill that is held but not used yet, or whose button is under the mouse. */
  readAimedSkill: () => AimedSkill | null;
  /** Where the mouse aims, in pixels of the window. Null when nothing aims. */
  readAim: () => MouseSpot | null;
  /** If somebody asked, since the last time, to lock the aim on a foe or to let go of it. */
  takeLock: () => boolean;
  /** The place of the card that was picked since the last time. The next presses pick only while there are cards. */
  takePick: (hasCards: boolean) => number | null;
  /** How far the camera should go since the last time: more than 0 is away. */
  takeZoom: () => number;
  /** Lets go of everything, because a window covers the game and hides the end of each press. */
  letGo: () => void;
}

export function listenToControls(parts: ControlParts): Controls {
  const { box, stick, findButton, wings, onMenu, onMap, onChat } = parts;
  const presses = new Presses();
  const picks = new Picks();
  const readMouse = listenToMouse(box);
  let isMouseAiming = true;
  let wantsLock = false;

  function dropAim(): void {
    isMouseAiming = false;
  }

  function askLock(): void {
    wantsLock = true;
  }

  for (const kind of ["pointermove", "pointerdown"] as const) {
    box.addEventListener(kind, () => {
      isMouseAiming = true;
    });
  }

  listenToMouseButtons(box, presses, askLock);
  listenToButtons(findButton, presses, dropAim);

  const openWings = listenToSwitch(wings);

  const keys = listenToKeys(presses, {
    onKeysAlone: dropAim,
    onMenu,
    onMap,
    onChat,
    onLock: askLock,
    onPick(place) {
      picks.pick(place);
    },
  });
  const gamepad = listenToGamepad(presses, picks, dropAim);
  const readers = [keys.readWalk, listenToStick(box, stick), gamepad.readWalk];

  return {
    readWalk() {
      const walks = readers.map((read) => read());

      // Who holds two things at once walks with the strongest one.
      return walks.reduce((best, walk) => (lengthOf(walk) > lengthOf(best) ? walk : best), STOPPED);
    },
    isSprinting: () => keys.isSprinting() || gamepad.isSprinting() || openWings.isOn(),
    playWith(hero) {
      if (hero !== presses.hero) {
        openWings.turnOff();
      }

      presses.playWith(hero);
    },
    takeWants: () => presses.take(),
    readAimedSkill: () => presses.readAimedSkill(),
    readAim: () => (isMouseAiming ? readMouse() : null),
    takeLock() {
      const isAsked = wantsLock;

      wantsLock = false;

      return isAsked;
    },
    takePick: (hasCards) => picks.take(hasCards),
    takeZoom: listenToZoom(box),
    letGo() {
      presses.cancelAll();
    },
  };
}
