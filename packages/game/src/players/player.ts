import { type Action, FREE } from "../combat/action";
import { type ComboStep, SKY_SWORD } from "../combat/skills";
import { type Levels, NO_LEVELS } from "../combat/upgrades";
import type { GroundPoint } from "../geometry/shapes";
import type { HeroKind } from "./hero";

/** Steps until each move can start again. Each hero has their own one behind these buttons. */
export interface Waits {
  readonly dodge: number;
  readonly whirlwind: number;
  readonly dash: number;
  readonly parry: number;
}

/** What everybody starts with, and never has more than. */
export const FULL_HEALTH = 100;

/** What somebody brings to a match, and keeps until its end. */
export interface Build {
  readonly hero: HeroKind;
  readonly levels: Levels;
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
   * The damage gathered for the strongest skill, from 0 to `SKY_SWORD.damageToFill`. Always a whole
   * number: shares such as 11/160 added one by one may stop at 0.9999999999999999, never full.
   */
  readonly power: number;
  /** The next swing or shot of the combo, and for how many steps it waits. */
  readonly combo: { readonly next: ComboStep; readonly steps: number };
  /** From 0, on the ground, to `FULL_HEALTH`. */
  readonly health: number;
  /** Steps in which nothing hurts. */
  readonly safeSteps: number;
  /** Steps until the health starts to come back. */
  readonly breathlessSteps: number;
}

export function placePlayer(
  { x, z }: GroundPoint,
  { hero = "swordswoman", levels = NO_LEVELS }: Partial<Build> = {},
): Player {
  return {
    hero,
    levels,
    x,
    z,
    heading: 0,
    speed: 0,
    action: FREE,
    waits: { dodge: 0, whirlwind: 0, dash: 0, parry: 0 },
    power: 0,
    combo: { next: 0, steps: 0 },
    health: FULL_HEALTH,
    safeSteps: 0,
    breathlessSteps: 0,
  };
}

export function hasFullPower({ power }: Pick<Player, "power">): boolean {
  return power >= SKY_SWORD.damageToFill;
}

export function isDodging({ action }: Player): boolean {
  return action.kind === "dodge";
}
