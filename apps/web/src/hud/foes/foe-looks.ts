import type { EnemyKind, Phase } from "@nelcota/game";

import { BACKLANDS_LOOKS } from "./looks/backlands-looks";
import { BEACH_LOOKS } from "./looks/beach-looks";
import { FARM_LOOKS } from "./looks/farm-looks";
import type { FoeLook, FoeLooks } from "./looks/foe-look";
import { HEART_LOOKS } from "./looks/heart-looks";

const LOOKS_BY_PHASE: Readonly<Record<Phase, FoeLooks>> = {
  ...FARM_LOOKS,
  4: BEACH_LOOKS,
  5: BACKLANDS_LOOKS,
  6: HEART_LOOKS,
};

/** What the player calls an enemy in a phase, and its picture. */
export function foeLookOf(kind: EnemyKind, phase: Phase): FoeLook {
  const look = LOOKS_BY_PHASE[phase][kind];

  if (look === undefined) {
    throw new Error(`Nobody called "${kind}" lives in the phase ${phase}.`);
  }

  return look;
}
