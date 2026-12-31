import type { Want } from "@nelcota/game";

interface Binding {
  readonly keys: readonly [string, ...string[]];
  /** Position on a standard gamepad. */
  readonly pad: number;
  /** Bit in PointerEvent.buttons. */
  readonly mouse?: 1 | 2;
}

/** Keep simultaneous presses in gamepad order. Every command also has a button on the page. */
const BINDINGS: { readonly [Key in Want]: Binding & { readonly want: Key } } = {
  dodge: { want: "dodge", keys: ["Space", "KeyK"], pad: 0 },
  swing: { want: "swing", keys: ["KeyJ", "Enter"], pad: 2, mouse: 1 },
  whirlwind: { want: "whirlwind", keys: ["KeyL"], pad: 3, mouse: 2 },
  dash: { want: "dash", keys: ["KeyQ"], pad: 1 },
  parry: { want: "parry", keys: ["KeyE"], pad: 5 },
  drink: { want: "drink", keys: ["KeyF"], pad: 4 },
  skySword: { want: "skySword", keys: ["KeyR"], pad: 7 },
  form: { want: "form", keys: ["KeyV"], pad: 11 },
};

export const ACTIONS = Object.values(BINDINGS);
