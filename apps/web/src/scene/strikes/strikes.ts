import type { HeroKind } from "@nelcota/game";
import { Group } from "three";

import { createBatPets } from "../bats/bat-pets";
import { createNightAura } from "../bats/night-aura";
import type { Character } from "../characters/character";
import { createTotalEclipse } from "../eclipse/total/total-eclipse";
import { createUmbralShadows } from "../eclipse/umbral-shadows";
import { createWaitingCrystals } from "../eclipse/waiting-crystals";
import { createIceCircle } from "../ice/ice-circle";
import { createBladeRibbon } from "./blade-ribbon";
import { createCounterLine } from "./counter-line";
import { createDashWind } from "./dash-wind";
import { createGuardArc } from "./guard-arc";
import type { StrikeEffect } from "./strike-effect";

/** The body that the lights follow, with the blades and the hand that they leave. */
export type Body = Pick<Character, "object" | "blades" | "palm">;

/** What goes with one hero even when they do nothing. */
function companyOf(hero: HeroKind, { object, palm }: Body): StrikeEffect[] {
  if (hero === "vampireMaid") {
    return [createBatPets(), createNightAura()];
  }

  return palm === null
    ? []
    : [createWaitingCrystals(), createUmbralShadows(object), createTotalEclipse(palm)];
}

/** Every light and wind that goes with the moves of one body. */
export function createStrikes(hero: HeroKind, body: Body): StrikeEffect {
  const effects = [
    ...body.blades.map(createBladeRibbon),
    createGuardArc(),
    createCounterLine(),
    createDashWind(),
    createIceCircle(),
    ...companyOf(hero, body),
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
