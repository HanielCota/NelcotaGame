import { type Enemy, isEnemy } from "../../enemies/enemy";
import { type GroundPoint, headingTo, metersBetween } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import { CONSTELLATION } from "./eclipse-skills";
import { isSealed } from "./moon-seal";

/** How often the line of sight looks for a wall. */
const LOOK_METERS = 0.25;

/** One crystal that leaves in this step. */
export interface Crystal {
  readonly heading: number;
  /** The name of who it follows, or null when it only goes ahead. */
  readonly prey: string | null;
}

/** If nothing tall is between two places. */
function isInSight(from: GroundPoint, to: GroundPoint): boolean {
  const meters = metersBetween(from, to);
  const looks = Math.ceil(meters / LOOK_METERS);

  return !Array.from({ length: looks }, (_, look) => (look + 1) / looks).some((share) =>
    stopsArrow({ x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share }),
  );
}

/** Who the crystals share: with a seal, near enough and in sight. Who is closest to the aim comes first. */
export function sealedInSight(from: GroundPoint, aim: GroundPoint, foes: readonly Foe[]): Foe[] {
  return foes
    .filter(isSealed)
    .filter((foe) => gapTo(from, foe) <= CONSTELLATION.sight && isInSight(from, foe))
    .toSorted((one, other) => gapTo(aim, one) - gapTo(aim, other));
}

/** From -1, for the first one, to 1, for the last one. */
function sideOf(crystal: number): number {
  const middle = (CONSTELLATION.crystals - 1) / 2;

  return (crystal - middle) / middle;
}

/** The crystal that leaves the shoulders of somebody in this step, or null. */
export function releasedCrystal(player: Player, foes: readonly Foe[]): Crystal | null {
  const { action, heading } = player;

  if (action.kind !== "constellation") {
    return null;
  }

  const { startsAt, secondsPerCrystal, crystals, opening, spread } = CONSTELLATION;
  const crystal = (action.steps - stepsIn(startsAt)) / stepsIn(secondsPerCrystal);

  if (!Number.isInteger(crystal) || crystal < 0 || crystal >= crystals) {
    return null;
  }

  const preys = sealedInSight(player, action.target, foes);
  const prey = preys[crystal % Math.max(preys.length, 1)];

  return prey === undefined
    ? { heading: heading + (crystal - (crystals - 1) / 2) * spread, prey: null }
    : { heading: headingTo(player, prey) + sideOf(crystal) * opening, prey: prey.id };
}

/** The fire that a crystal leaves on who it hits. Another one only starts its time again. */
export const ABYSS_FIRE = { seconds: 1.5, secondsPerDrop: 0.5, damage: 3 } as const;

export function isBurning(foe: Foe): foe is Enemy {
  return isEnemy(foe) && foe.burnSteps > 0;
}
