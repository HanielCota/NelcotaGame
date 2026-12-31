import type { HeroKind } from "@nelcota/game";
import { Group } from "three";

import { createBatPets } from "../bats/bat-pets";
import { createNightAura } from "../bats/night-aura";
import { createCloakWave, createEmberShell } from "../bonfire/ember-cloak";
import { createFlameLane } from "../bonfire/flame-lane";
import { createStaffLight } from "../bonfire/staff-light";
import type { Character } from "../characters/character";
import { createWaitingFlames } from "../eclipse/abyss/waiting-flames";
import { createVoidOrb } from "../eclipse/orb/void-orb";
import { createTotalEclipse } from "../eclipse/total/total-eclipse";
import { createUmbralShadows } from "../eclipse/umbral-shadows";
import { createWorldLift } from "../gravity/collapse/world-lift";
import { createHandHole } from "../gravity/hand-hole";
import { createMirrorDome } from "../gravity/mirror-dome";
import { createPresence } from "../gravity/presence";
import { createIceCircle } from "../ice/ice-circle";
import { createAfterImage } from "../imperial/form/after-image";
import { createEmperorWings } from "../imperial/form/emperor-wings";
import { createFlashTrail } from "../imperial/form/flash-trail";
import { createGoldenShell } from "../imperial/form/golden-shell";
import { createSwordGarden } from "../imperial/form/sword-garden";
import { createLeafCompany } from "../imperial/leaves/leaf-company";
import { createBladeRibbon } from "./blade-ribbon";
import { createCounterLine } from "./counter-line";
import { createDashWind } from "./dash-wind";
import { createGuardArc } from "./guard-arc";
import type { StrikeEffect } from "./strike-effect";

/** The body that the lights follow, with the blades and the hand that they leave. */
export type Body = Pick<Character, "object" | "blades" | "palm" | "orb">;

/** What goes with one hero even when they do nothing. */
function companyOf(hero: HeroKind, { object, palm, orb }: Body): StrikeEffect[] {
  if (hero === "vampireMaid") {
    return [createBatPets(), createNightAura()];
  }

  if (hero === "bonfireMage" && orb !== null) {
    return [createStaffLight(orb), createFlameLane(), createCloakWave()];
  }

  if (hero === "gravityMage" && palm !== null) {
    return [createHandHole(palm), createPresence(), createMirrorDome(), createWorldLift()];
  }

  if (hero === "leafSwordsman") {
    return [
      createLeafCompany(),
      createSwordGarden(),
      createGoldenShell(),
      createEmperorWings(),
      createFlashTrail(),
      createAfterImage(object),
    ];
  }

  if (hero !== "eclipseMage" || palm === null || orb === null) {
    return [];
  }

  return [
    createVoidOrb(orb),
    createWaitingFlames(orb),
    createUmbralShadows(object),
    createTotalEclipse(palm),
  ];
}

/** Every light and wind that goes with the moves of one body. */
export function createStrikes(hero: HeroKind, body: Body): StrikeEffect {
  const effects = [
    ...body.blades.map(createBladeRibbon),
    createGuardArc(),
    createCounterLine(),
    createDashWind(),
    createIceCircle(),
    createEmberShell(),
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
