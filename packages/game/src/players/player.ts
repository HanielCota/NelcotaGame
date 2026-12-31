import { type Gifts, NO_GIFTS } from "../blessings/blessings";
import { type Action, FREE } from "../combat/action";
import { type Night, NIGHTFALL, NO_NIGHT } from "../combat/axe/axe-skills";
import { METEOR_CALL } from "../combat/bonfire/bonfire-skills";
import { TOTAL_ECLIPSE } from "../combat/eclipse/eclipse-skills";
import type { Mirror } from "../combat/gravity/arcane-mirror";
import { COLLAPSE } from "../combat/gravity/gravity-skills";
import type { Carried } from "../combat/gravity/hold/carried";
import { KATANA_FORM, type LeafForm } from "../combat/leaves/leaf-form";
import { SUPREME_RELEASE } from "../combat/leaves/leaf-skills";
import { type ComboStep, SKY_SWORD } from "../combat/skills";
import { CALM_STORM, type StormForm } from "../combat/storm/storm-form";
import { ASCENSION } from "../combat/storm/storm-skills";
import { type Levels, NO_LEVELS } from "../combat/upgrades";
import type { GroundPoint } from "../geometry/shapes";
import { stepsIn } from "../time";
import type { HeroKind } from "./hero";
import type { OutfitName } from "./outfits";
import type { Ailment } from "./vitals/ailments";
import type { Barrier } from "./vitals/barrier";

/** Steps until each move can start again. Each hero has their own one behind these buttons. */
export interface Waits {
  readonly dodge: number;
  readonly whirlwind: number;
  readonly dash: number;
  readonly parry: number;
  readonly drink: number;
  /** Only for who changes what they hold. */
  readonly form: number;
}

/** The full health of almost every hero. */
export const FULL_HEALTH = 100;

/**
 * What each hero starts a phase with, and never has more than. The mage of the eclipse pays for how
 * hard she hits, the one of the bonfire for what she gives back, and the runner of the storm for
 * being so hard to reach.
 */
export const FULL_HEALTHS: Readonly<Record<HeroKind, number>> = {
  swordswoman: FULL_HEALTH,
  iceArcher: FULL_HEALTH,
  vampireMaid: FULL_HEALTH,
  eclipseMage: 75,
  bonfireMage: 80,
  gravityMage: FULL_HEALTH,
  leafSwordsman: FULL_HEALTH,
  stormRunner: 80,
};

/** What each rebirth takes from the most health that somebody may have, until the phase ends. */
const HEALTH_PER_REBIRTH = 10;

/** Who fights up close has to leave the blows more often, so they hold one roll more. */
const CLOSE_STAMINA = 150;
const FAR_STAMINA = 120;

/** What each hero may spend in rolls and skills before a rest. */
export const FULL_STAMINAS: Readonly<Record<HeroKind, number>> = {
  swordswoman: CLOSE_STAMINA,
  iceArcher: FAR_STAMINA,
  vampireMaid: CLOSE_STAMINA,
  eclipseMage: FAR_STAMINA,
  bonfireMage: FAR_STAMINA,
  gravityMage: FAR_STAMINA,
  leafSwordsman: CLOSE_STAMINA,
  stormRunner: CLOSE_STAMINA,
};

/** The damage that makes the strongest skill of each hero ready. For the mage they are steps. */
export const POWER_TO_FILL: Readonly<Record<HeroKind, number>> = {
  swordswoman: SKY_SWORD.damageToFill,
  iceArcher: SKY_SWORD.damageToFill,
  vampireMaid: NIGHTFALL.damageToFill,
  eclipseMage: stepsIn(TOTAL_ECLIPSE.rechargeSeconds),
  bonfireMage: METEOR_CALL.powerToFill,
  gravityMage: COLLAPSE.damageToFill,
  leafSwordsman: SUPREME_RELEASE.powerToFill,
  stormRunner: ASCENSION.powerToFill,
};

/** What somebody bought before a match. */
export interface Kit {
  readonly levels: Levels;
  /** Null for the clothes that the hero always had. */
  readonly outfit: OutfitName | null;
  /** How many drinks are left in the bag. */
  readonly drinks: number;
}

/** Of who never bought anything. */
export const NO_KIT: Kit = { levels: NO_LEVELS, outfit: null, drinks: 0 };

/** What somebody brings to a match, and does not lose when they fall. */
export interface Build extends Kit {
  readonly hero: HeroKind;
  /** What the defeated bosses gave them. */
  readonly gifts: Gifts;
  /** How many times they were born again in this phase. */
  readonly rebirths: number;
  /** The coins of this phase, which only get to the account when its last boss falls. */
  readonly purse: number;
}

export interface Player extends Build {
  readonly x: number;
  readonly z: number;
  /** 0 looks to the south and a quarter of a turn looks to the east. */
  readonly heading: number;
  /** Meters per second, to where the body looks. Only who shoots while walking goes to another side. */
  readonly speed: number;
  readonly action: Action;
  readonly waits: Waits;
  /**
   * What was gathered for the strongest skill, from 0 to `POWER_TO_FILL`, and never a share of it:
   * shares such as 11/160 added one by one may stop at 0.9999999999999999, never full.
   */
  readonly power: number;
  /** The next swing or shot of the combo, and for how many steps it waits. */
  readonly combo: { readonly next: ComboStep; readonly steps: number };
  /** From 0, on the ground, to `mostHealthOf`. */
  readonly health: number;
  /** Steps in which nothing hurts. */
  readonly safeSteps: number;
  /** Steps until the health starts to come back. */
  readonly breathlessSteps: number;
  /** What the roll and the skills spend, from 0 to the one of the hero in `FULL_STAMINAS`. */
  readonly stamina: number;
  /** Steps until the stamina starts to come back. */
  readonly windedSteps: number;
  /** Steps until the axe that somebody threw is in their hands again. */
  readonly unarmedSteps: number;
  readonly night: Night;
  /** What the gravity mage holds in the air, or null when the hand is empty. */
  readonly carried: Carried | null;
  /** The barrier that gives the blows back, or null when it is not open. */
  readonly mirror: Mirror | null;
  /** What a blow of a boss left on them. Never two at once. */
  readonly ailment: Ailment | null;
  /** Steps in which no other one gets to them. */
  readonly resistSteps: number;
  /** What takes the blows in their place, or null. */
  readonly barrier: Barrier | null;
  /** What the blade of the swordsman of the leaves is now. Null for everybody else. */
  readonly form: LeafForm | null;
  /** The daggers, the jumps and the supreme form of the runner of the storm. Null for the others. */
  readonly storm: StormForm | null;
}

/** The most health that somebody may have now. */
export function mostHealthOf({ hero, rebirths }: Pick<Player, "hero" | "rebirths">): number {
  return FULL_HEALTHS[hero] - rebirths * HEALTH_PER_REBIRTH;
}

export function placePlayer({ x, z }: GroundPoint, build: Partial<Build> = {}): Player {
  const { hero, levels, outfit, drinks, gifts, rebirths, purse } = {
    hero: "swordswoman" as const,
    gifts: NO_GIFTS,
    rebirths: 0,
    purse: 0,
    ...NO_KIT,
    ...build,
  };

  return {
    hero,
    levels,
    outfit,
    drinks,
    gifts,
    rebirths,
    purse,
    x,
    z,
    heading: 0,
    speed: 0,
    action: FREE,
    waits: { dodge: 0, whirlwind: 0, dash: 0, parry: 0, drink: 0, form: 0 },
    power: 0,
    combo: { next: 0, steps: 0 },
    health: mostHealthOf({ hero, rebirths }),
    safeSteps: 0,
    breathlessSteps: 0,
    stamina: FULL_STAMINAS[hero],
    windedSteps: 0,
    unarmedSteps: 0,
    night: NO_NIGHT,
    carried: null,
    mirror: null,
    ailment: null,
    resistSteps: 0,
    barrier: null,
    form: hero === "leafSwordsman" ? KATANA_FORM : null,
    storm: hero === "stormRunner" ? CALM_STORM : null,
  };
}

export function hasFullPower({ hero, power }: Pick<Player, "hero" | "power">): boolean {
  return power >= POWER_TO_FILL[hero];
}

/** The player with more of the power that the blows gather. */
export function gainPower(player: Player, more: number): Player {
  return { ...player, power: Math.min(player.power + more, POWER_TO_FILL[player.hero]) };
}

export function isDodging({ action }: Player): boolean {
  return action.kind === "dodge";
}
