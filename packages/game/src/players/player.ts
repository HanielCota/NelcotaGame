import { HERO_STATS } from "../balance/hero-stats";
import { type Gifts, NO_GIFTS } from "../blessings/blessings";
import { type Action, FREE } from "../combat/action";
import { type Night, NO_NIGHT } from "../combat/axe/axe-skills";
import { KATANA_FORM, type LeafForm } from "../combat/leaves/leaf-form";
import { foldBody, type PaperBody } from "../combat/paper/folded-body";
import type { ComboStep } from "../combat/skills";
import { CALM_STORM, type StormForm } from "../combat/storm/storm-form";
import { type Levels, NO_LEVELS } from "../combat/upgrades";
import type { GroundPoint } from "../geometry/shapes";
import type { HeroKind } from "./hero";
import type { OutfitName } from "./outfits";
import type { Ailment } from "./vitals/ailments";
import type { Barrier } from "./vitals/barrier";

export { FULL_HEALTH, HERO_STATS } from "../balance/hero-stats";

/** Steps until each move can start again. Each hero has their own one behind these buttons. */
export interface Waits {
  readonly dodge: number;
  readonly whirlwind: number;
  readonly dash: number;
  readonly parry: number;
  readonly drink: number;
  /** Only for who changes what they hold. */
  readonly form: number;
  /** Only for who has a sixth skill. */
  readonly clones: number;
}

/** Health lost on each rebirth until the phase ends. */
const HEALTH_PER_REBIRTH = 10;

/** What the mud takes each time from the most health of somebody, until the boss who threw it falls. */
export const SAP = { share: 0.1, most: 3 } as const;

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
  /** How many times the mud of a boss took some of the most health that they can have. */
  readonly sapped: number;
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
   * What was gathered for the strongest skill, from 0 to the power of this hero, and never a share of it:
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
  /** What the roll and the skills spend, from 0 to the full stamina of this hero. */
  readonly stamina: number;
  /** Steps until the stamina starts to come back. */
  readonly windedSteps: number;
  /** Steps until the axe that somebody threw is in their hands again. */
  readonly unarmedSteps: number;
  readonly night: Night;
  /** What a blow of a boss left on them. Never two at once. */
  readonly ailment: Ailment | null;
  /** Steps in which no other one gets to them. */
  readonly resistSteps: number;
  /** What takes the blows in their place, or null. */
  readonly barrier: Barrier | null;
  /** Steps until the jerkin that a boss gave takes another blow. */
  readonly jerkinSteps: number;
  /** What the blade of the swordsman of the leaves is now. Null for everybody else. */
  readonly form: LeafForm | null;
  /** What the body of the paper angel remembers. Null for everybody else. */
  readonly paper: PaperBody | null;
  /** Only Raizen maintains marks, jumps and ascension. */
  readonly storm: StormForm | null;
}

/** The most health that somebody may have now. */
export function mostHealthOf({
  hero,
  rebirths,
  sapped,
}: Pick<Player, "hero" | "rebirths" | "sapped">): number {
  const { health } = HERO_STATS[hero];

  return health - rebirths * HEALTH_PER_REBIRTH - Math.round(health * SAP.share * sapped);
}

export function placePlayer({ x, z }: GroundPoint, build: Partial<Build> = {}): Player {
  const { hero, levels, outfit, drinks, gifts, rebirths, sapped, purse } = {
    hero: "swordswoman" as const,
    gifts: NO_GIFTS,
    rebirths: 0,
    sapped: 0,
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
    sapped,
    purse,
    x,
    z,
    heading: 0,
    speed: 0,
    action: FREE,
    waits: { dodge: 0, whirlwind: 0, dash: 0, parry: 0, drink: 0, form: 0, clones: 0 },
    power: 0,
    combo: { next: 0, steps: 0 },
    health: mostHealthOf({ hero, rebirths, sapped }),
    safeSteps: 0,
    breathlessSteps: 0,
    stamina: HERO_STATS[hero].stamina,
    windedSteps: 0,
    unarmedSteps: 0,
    night: NO_NIGHT,
    ailment: null,
    resistSteps: 0,
    barrier: null,
    jerkinSteps: 0,
    form: hero === "leafSwordsman" ? KATANA_FORM : null,
    paper: hero === "paperAngel" ? foldBody({ x, z }) : null,
    storm: hero === "stormRunner" ? CALM_STORM : null,
  };
}

export function hasFullPower({ hero, power }: Pick<Player, "hero" | "power">): boolean {
  return power >= HERO_STATS[hero].power;
}

/** The player with more of the power that the blows gather. */
export function gainPower(player: Player, more: number): Player {
  return { ...player, power: Math.min(player.power + more, HERO_STATS[player.hero].power) };
}

export function isDodging({ action }: Player): boolean {
  return action.kind === "dodge";
}
