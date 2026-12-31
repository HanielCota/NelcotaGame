import type { Want } from "../../players/command";
import type { HeroKind } from "../../players/hero";

/** The skills that start on the way down of their button, because they need no aim. */
const AT_ONCE: Readonly<Partial<Record<HeroKind, readonly Want[]>>> = {
  engraver: ["whirlwind", "dash", "skySword"],
  leafSwordsman: ["whirlwind", "form"],
  stormRunner: ["dash", "form"],
};

/** The skills that grow while their button is down, and leave when it goes up. */
const GROWS_WHILE_HELD: Readonly<Partial<Record<HeroKind, Want>>> = { stormRunner: "dash" };

/** What goes on after its button goes up, and stops when somebody attacks. */
const ENDS_WITH_ATTACK: Readonly<Partial<Record<HeroKind, readonly Want[]>>> = {
  engraver: ["dash", "parry"],
  leafSwordsman: ["whirlwind", "form"],
};

/** If a new attack would end this move of this hero. */
export function endsWithAttack(hero: HeroKind, want: Want): boolean {
  return ENDS_WITH_ATTACK[hero]?.includes(want) ?? false;
}

/** If this move of this hero does not wait for its button to go up. */
export function startsAtOnce(hero: HeroKind, want: Want): boolean {
  return AT_ONCE[hero]?.includes(want) ?? false;
}

/** If this move of this hero also needs to know when its button goes up. */
export function growsWhileHeld(hero: HeroKind, want: Want): boolean {
  return GROWS_WHILE_HELD[hero] === want;
}
