import type { HeroKind } from "@nelcota/game";
import { Group } from "three";

import { createBatPets } from "../bats/bat-pets";
import { createNightAura } from "../bats/night-aura";
import type { HeldBlade } from "../characters/weapons/sword";
import { createIceCircle } from "../ice/ice-circle";
import { createBladeRibbon } from "./blade-ribbon";
import { createCounterLine } from "./counter-line";
import { createDashWind } from "./dash-wind";
import { createGuardArc } from "./guard-arc";
import type { StrikeEffect } from "./strike-effect";

/** What goes with one hero even when they do nothing. */
function companyOf(hero: HeroKind): StrikeEffect[] {
  return hero === "vampireMaid" ? [createBatPets(), createNightAura()] : [];
}

/** Every light and wind that goes with the moves of one body, which holds these blades. */
export function createStrikes(hero: HeroKind, blades: readonly HeldBlade[]): StrikeEffect {
  const effects = [
    ...blades.map(createBladeRibbon),
    createGuardArc(),
    createCounterLine(),
    createDashWind(),
    createIceCircle(),
    ...companyOf(hero),
  ];
  const object = new Group();

  object.add(...effects.map((effect) => effect.object));

  return {
    object,
    show(pose, seconds) {
      for (const effect of effects) {
        effect.show(pose, seconds);
      }
    },
  };
}
