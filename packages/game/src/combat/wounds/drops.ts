import type { Enemy } from "../../enemies/enemy";
import { BLEEDING } from "../axe/bleeding";
import { BLAZE } from "../bonfire/blaze";
import { ABYSS_FIRE } from "../eclipse/crystals";
import type { Strike } from "../strikes";
import { isDropping } from "./wound";

/** What hurts by itself in this step, and who opened it. */
export interface Drop {
  readonly who: string;
  readonly strike: Strike;
}

function dropOn(foe: Enemy, who: string, kind: Strike["kind"], damage: number): Drop {
  const here = { x: foe.x, z: foe.z };

  return { who, strike: { kind, from: here, to: here, hits: [{ foe, damage }] } };
}

/** The wounds and the fires that hurt this enemy in the step that comes now. */
export function dropsOn(foe: Enemy): Drop[] {
  const { bleedSteps, woundedBy, burnSteps, burntBy, blazeSteps, blazeBy } = foe;
  const drops: Drop[] = [];

  if (woundedBy !== null && isDropping(bleedSteps, BLEEDING)) {
    drops.push(dropOn(foe, woundedBy, "bleeding", BLEEDING.damage));
  }

  if (burntBy !== null && isDropping(burnSteps, ABYSS_FIRE)) {
    drops.push(dropOn(foe, burntBy, "abyssFire", ABYSS_FIRE.damage));
  }

  if (blazeBy !== null && isDropping(blazeSteps, BLAZE)) {
    drops.push(dropOn(foe, blazeBy, "blaze", BLAZE.damage));
  }

  return drops;
}
