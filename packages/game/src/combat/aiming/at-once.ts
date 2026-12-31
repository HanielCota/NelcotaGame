import { HERO_COMBAT } from "../../balance/hero-combat";
import type { Want } from "../../players/command";
import type { HeroKind } from "../../players/hero";

/** If a new attack would end this move of this hero. */
export function endsWithAttack(hero: HeroKind, want: Want): boolean {
  return HERO_COMBAT[hero].endsWithAttack?.includes(want) ?? false;
}

/** If this move of this hero does not wait for its button to go up. */
export function startsAtOnce(hero: HeroKind, want: Want): boolean {
  return growsWhileHeld(hero, want) || HERO_COMBAT[hero].atOnce?.includes(want) === true;
}

/** A charged skill also needs to know when the button comes up. */
export function growsWhileHeld(hero: HeroKind, want: Want): boolean {
  return HERO_COMBAT[hero].charged === want;
}
