import { Group } from "three";

import type { HeldSword } from "../characters/weapons/sword";
import { createIceCircle } from "../ice/ice-circle";
import { createBladeRibbon } from "./blade-ribbon";
import { createCounterLine } from "./counter-line";
import { createDashWind } from "./dash-wind";
import { createGuardArc } from "./guard-arc";
import { createQuickWind } from "./quick-wind";
import type { StrikeEffect } from "./strike-effect";

/** Every light and wind that goes with the moves of one body, which holds these swords. */
export function createStrikes(swords: readonly HeldSword[]): StrikeEffect {
  const effects = [
    ...swords.map(createBladeRibbon),
    createGuardArc(),
    createCounterLine(),
    createDashWind(),
    createQuickWind(),
    createIceCircle(),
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
