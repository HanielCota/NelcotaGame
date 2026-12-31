import { NIGHTFALL } from "../combat/axe/axe-skills";
import { METEOR_CALL } from "../combat/bonfire/bonfire-skills";
import { TOTAL_ECLIPSE } from "../combat/eclipse/eclipse-skills";
import { PEACOCK_CALL } from "../combat/engraving/engraving-skills";
import { SUPREME_RELEASE } from "../combat/leaves/leaf-skills";
import { SKY_SWORD } from "../combat/skills";
import { ASCENSION } from "../combat/storm/storm-skills";
import type { HeroKind } from "../players/hero";
import { stepsIn } from "../time";

export const FULL_HEALTH = 100;
const CLOSE_STAMINA = 150;
const FAR_STAMINA = 120;

interface HeroStats {
  readonly health: number;
  readonly stamina: number;
  /** Power needed for the strongest move. The eclipse mage counts steps. */
  readonly power: number;
}

/** Before rebirths and blessings. The two mages trade health for damage and healing. */
export const HERO_STATS: Readonly<Record<HeroKind, HeroStats>> = {
  swordswoman: { health: FULL_HEALTH, stamina: CLOSE_STAMINA, power: SKY_SWORD.damageToFill },
  iceArcher: { health: FULL_HEALTH, stamina: FAR_STAMINA, power: SKY_SWORD.damageToFill },
  vampireMaid: { health: FULL_HEALTH, stamina: CLOSE_STAMINA, power: NIGHTFALL.damageToFill },
  eclipseMage: { health: 75, stamina: FAR_STAMINA, power: stepsIn(TOTAL_ECLIPSE.rechargeSeconds) },
  bonfireMage: { health: 80, stamina: FAR_STAMINA, power: METEOR_CALL.powerToFill },
  engraver: { health: FULL_HEALTH, stamina: FAR_STAMINA, power: PEACOCK_CALL.damageToFill },
  stormRunner: { health: 80, stamina: CLOSE_STAMINA, power: ASCENSION.powerToFill },
  leafSwordsman: {
    health: FULL_HEALTH,
    stamina: CLOSE_STAMINA,
    power: SUPREME_RELEASE.powerToFill,
  },
};
