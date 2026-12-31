import type { HeroKind, Want } from "@nelcota/game";

interface Binding {
  readonly want: Want;
  readonly keys: readonly [string, ...string[]];
  /** Position on a standard gamepad. */
  readonly pad: number;
  /** Bit in PointerEvent.buttons. */
  readonly mouse?: 1 | 2;
}

/** Keep simultaneous presses in gamepad order. Every command also has a button on the page. */
const USUAL: readonly Binding[] = [
  { want: "dodge", keys: ["Space", "KeyK"], pad: 0 },
  { want: "swing", keys: ["KeyJ", "Enter"], pad: 2, mouse: 1 },
  { want: "whirlwind", keys: ["KeyL"], pad: 3, mouse: 2 },
  { want: "dash", keys: ["KeyQ"], pad: 1 },
  { want: "parry", keys: ["KeyE"], pad: 5 },
  { want: "drink", keys: ["KeyF", "KeyG"], pad: 4 },
  { want: "skySword", keys: ["KeyR"], pad: 7 },
  { want: "form", keys: ["KeyV"], pad: 11 },
];

/** The paper angel has more moves than the others, and they take the best place of the drink. */
const OF_PAPER_ANGEL: readonly Binding[] = [
  ...USUAL.filter(({ want }) => want !== "drink"),
  { want: "bomb", keys: ["KeyC"], pad: 4 },
  { want: "clones", keys: ["KeyF"], pad: 10 },
  { want: "drink", keys: ["KeyG"], pad: 8 },
];

/** What each key and each button asks for. Null for before somebody plays. */
export function bindingsOf(hero: HeroKind | null): readonly Binding[] {
  return hero === "paperAngel" ? OF_PAPER_ANGEL : USUAL;
}
