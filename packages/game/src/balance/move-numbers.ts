import { AXE_THROW, BAT_CALL, BAT_POUNCE, CLEAVES, NIGHTFALL } from "../combat/axe/axe-skills";
import { BAT_FLOCK } from "../combat/axe/bat-flock";
import { THROWN_AXE } from "../combat/axe/thrown-axe";
import { EMBER_CLOAK, FLAME_LANE, HEARTH_CALL } from "../combat/bonfire/bonfire-skills";
import { HEARTH } from "../combat/bonfire/hearth";
import { LAVA_METEOR } from "../combat/bonfire/lava-meteor";
import { ARROWS } from "../combat/bow/arrow-kinds";
import { ICE_RAIN } from "../combat/bow/arrow-rain";
import { RAIN_SHOT } from "../combat/bow/bow-skills";
import { FROST_LEAP, ICE_VOLLEY } from "../combat/bow/ice-skills";
import { FALLING_SWORD } from "../combat/called/falling-sword";
import { WIND } from "../combat/called/whirlwind";
import {
  CONSTELLATION,
  SEAL_CALL,
  TOTAL_ECLIPSE,
  UMBRAL_STEP,
} from "../combat/eclipse/eclipse-skills";
import { SHARDS } from "../combat/eclipse/moon-seal";
import { UMBRAL_RIFT } from "../combat/eclipse/umbral-rift";
import { JAGUAR } from "../combat/engraving/beasts/jaguar";
import { OX } from "../combat/engraving/beasts/ox";
import { PEACOCK_PAGE } from "../combat/engraving/beasts/peacock-page";
import { JAGUAR_CALL, OX_RIDE, PAGE_FOLD } from "../combat/engraving/engraving-skills";
import {
  EXECUTION,
  EXTERMINATION,
  FINAL_CUT,
  FLASH_STEP,
  LIGHT_PRISON,
  WHITE_RAY,
} from "../combat/leaves/leaf-skills";
import { COUNTER, DASH, PARRY, SWINGS, WHIRLWIND } from "../combat/skills";
import { DAGGER_FLIGHT } from "../combat/storm/storm-marks";
import {
  JUDGEMENT,
  MARK_JUMP,
  MARKED_DAGGER,
  STORM_CUTS,
  THUNDER_TOP,
} from "../combat/storm/storm-skills";
import type { UpgradedMove } from "../combat/upgrades";
import type { HeroKind } from "../players/hero";

export interface MoveNumbers {
  /**
   * Of its strongest blow, without what a guard gives back and without a frozen or bleeding
   * enemy. Null for what hurts nobody.
   */
  readonly damage: number | null;
  /** The health that it gives to each person, or protects. Only for what cares for somebody. */
  readonly care?: number;
  /** In seconds. Null for what has no wait. */
  readonly wait: number | null;
}

/** What a move does before any upgrade, for who has to choose one. */
export const MOVE_NUMBERS: Readonly<Record<HeroKind, Readonly<Record<UpgradedMove, MoveNumbers>>>> =
  {
    swordswoman: {
      swing: { damage: SWINGS[2].damage, wait: null },
      whirlwind: { damage: WIND.damage, wait: WHIRLWIND.wait },
      dash: { damage: DASH.damage, wait: DASH.wait },
      parry: { damage: COUNTER.damage, wait: PARRY.wait },
      skySword: { damage: FALLING_SWORD.coreDamage, wait: null },
    },
    iceArcher: {
      swing: { damage: ARROWS.strongIceArrow.damage, wait: null },
      whirlwind: { damage: ICE_RAIN.damage, wait: RAIN_SHOT.wait },
      dash: { damage: ARROWS.volleyArrow.damage, wait: ICE_VOLLEY.wait },
      parry: { damage: FROST_LEAP.damage, wait: FROST_LEAP.wait },
      skySword: { damage: ARROWS.winterArrow.damage, wait: null },
    },
    vampireMaid: {
      swing: { damage: CLEAVES[2].damage, wait: null },
      whirlwind: { damage: THROWN_AXE.damage, wait: AXE_THROW.wait },
      dash: { damage: BAT_POUNCE.damage, wait: BAT_POUNCE.wait },
      parry: { damage: BAT_FLOCK.damage, wait: BAT_CALL.wait },
      skySword: { damage: NIGHTFALL.damage, wait: null },
    },
    eclipseMage: {
      swing: { damage: ARROWS.strongDart.damage, wait: null },
      // The circle hurts nobody, and the shards that it leaves do.
      whirlwind: { damage: SHARDS.bossDamage[3], wait: SEAL_CALL.wait },
      dash: { damage: ARROWS.starCrystal.damage, wait: CONSTELLATION.wait },
      parry: { damage: UMBRAL_RIFT.implosionDamage, wait: UMBRAL_STEP.wait },
      skySword: { damage: TOTAL_ECLIPSE.burstDamage, wait: null },
    },
    bonfireMage: {
      swing: { damage: ARROWS.strongSpark.damage, wait: null },
      whirlwind: {
        damage: HEARTH.damage,
        care: HEARTH.heals * HEARTH.beats,
        wait: HEARTH_CALL.wait,
      },
      dash: { damage: FLAME_LANE.damageOnFire, wait: FLAME_LANE.wait },
      parry: { damage: null, care: EMBER_CLOAK.holds, wait: EMBER_CLOAK.wait },
      skySword: { damage: LAVA_METEOR.coreDamage, wait: null },
    },
    engraver: {
      swing: { damage: ARROWS.paperFalcon.damage, wait: null },
      whirlwind: { damage: JAGUAR.damage, wait: JAGUAR_CALL.wait },
      dash: { damage: OX.damage, wait: OX_RIDE.wait },
      parry: { damage: PAGE_FOLD.damage, wait: PAGE_FOLD.wait },
      skySword: { damage: PEACOCK_PAGE.damage, wait: null },
    },
    // The strongest of each button, whatever he holds. The waits are of the katana.
    leafSwordsman: {
      swing: { damage: ARROWS.seaWave.damage, wait: null },
      whirlwind: { damage: ARROWS.whiteRay.damage, wait: WHITE_RAY.wait },
      dash: { damage: EXTERMINATION.damage * EXTERMINATION.cuts, wait: LIGHT_PRISON.wait },
      parry: { damage: EXECUTION.damage, wait: FLASH_STEP.secondsPerCharge },
      skySword: { damage: FINAL_CUT.damage, wait: null },
    },
    // Of his usual form, but for the last blow, which only the supreme one has.
    stormRunner: {
      swing: { damage: STORM_CUTS[3].damage, wait: null },
      whirlwind: { damage: DAGGER_FLIGHT.damage, wait: MARKED_DAGGER.secondsPerCharge },
      dash: { damage: THUNDER_TOP.stages[2].damage, wait: THUNDER_TOP.wait },
      parry: { damage: MARK_JUMP.damage, wait: MARK_JUMP.wait },
      skySword: { damage: JUDGEMENT.burstDamage + JUDGEMENT.cuts * JUDGEMENT.damage, wait: null },
    },
  };
