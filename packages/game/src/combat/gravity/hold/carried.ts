import { canFloat } from "../../../enemies/blows";
import { type Enemy, isEnemy, type Perch } from "../../../enemies/enemy";
import { LEASH_METERS } from "../../../enemies/leash";
import { ENEMIES } from "../../../enemies/traits";
import { approach, clamp, smoothstep } from "../../../geometry/blend";
import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../../geometry/shapes";
import { stopsArrow } from "../../../movement/solids";
import type { Command } from "../../../players/command";
import type { Player } from "../../../players/player";
import { STEP_SECONDS } from "../../../time";
import { isPast } from "../../action";
import { walkHeading } from "../../aiming/aim";
import type { Foe } from "../../foe";
import { BOSS_LEVITATION, GLIDE, LEVITATION } from "../gravity-skills";

/** Without a pointer, it floats this far ahead of him. */
const AHEAD_METERS = 4.5;

/** Nobody takes a boss farther than this from its place, or it would give up and heal. */
const ROAM_METERS = LEASH_METERS - 3;

/** What the wand of somebody holds in the air, and exactly where. */
export interface Carried extends Perch {
  /** The name of who floats, or null for something of the ground. */
  readonly foe: string | null;
  readonly steps: number;
}

export function isBossFoe(foe: Foe | undefined): foe is Enemy {
  return foe !== undefined && isEnemy(foe) && ENEMIES[foe.kind].isBoss;
}

/** Who is weak is already in the air, or is a boss that has just come back from it. */
export function canLift(foe: Foe): foe is Enemy {
  return isEnemy(foe) && canFloat(foe) && foe.weakSteps === 0;
}

/** The same place, or the closest one where a boss still remembers its home. */
export function roamOf(foe: Foe | undefined, place: GroundPoint): GroundPoint {
  if (!isBossFoe(foe)) {
    return place;
  }

  const meters = metersBetween(foe.home, place);

  return meters <= ROAM_METERS
    ? place
    : pointAhead(foe.home, headingTo(foe.home, place), ROAM_METERS);
}

/** One step through the air to a place, along the walls that are on the way. */
export function glide(
  from: GroundPoint,
  to: GroundPoint,
  { pace, metersPerSecond }: { pace: number; metersPerSecond: number },
): GroundPoint {
  const meters = Math.min(
    metersBetween(from, to) * approach(pace, STEP_SECONDS),
    metersPerSecond * STEP_SECONDS,
  );
  const ahead = pointAhead(from, headingTo(from, to), meters);
  const ways = [ahead, { x: ahead.x, z: from.z }, { x: from.x, z: ahead.z }];

  // Who was lifted against a wall gets out of it before anything stops them.
  return stopsArrow(from) ? ahead : (ways.find((way) => !stopsArrow(way)) ?? { ...from });
}

/** How far from his feet it may be: the skin of a boss does not touch him. */
function nearestTo(foe: Foe | undefined): number {
  return LEVITATION.nearest + (isBossFoe(foe) ? foe.radius : 0);
}

/** Where he asks it to be now. */
function askedPlace(player: Player, command: Command, foe: Foe | undefined): GroundPoint {
  const { target } = command;

  if (target === null) {
    return pointAhead(player, walkHeading(command) ?? player.heading, AHEAD_METERS);
  }

  const meters = clamp(metersBetween(player, target), nearestTo(foe), LEVITATION.farthest);

  return pointAhead(player, headingTo(player, target), meters);
}

/** One step of what floats, after the pointer of who holds it. */
export function stepCarried(
  carried: Carried,
  player: Player,
  command: Command,
  foe: Foe | undefined,
): Carried {
  const isBoss = isBossFoe(foe);
  const asked = roamOf(foe, askedPlace(player, command, foe));
  const { x, z } = glide(carried, asked, isBoss ? GLIDE.boss : GLIDE.light);
  const steps = carried.steps + 1;
  const height = isBoss ? BOSS_LEVITATION.height : LEVITATION.height;

  return {
    ...carried,
    x,
    z,
    steps,
    height: height * smoothstep(steps * STEP_SECONDS, 0, LEVITATION.risesFor),
  };
}

/** If it already left the ground, so he may throw it or let it go. */
export function isHeldUp({ carried }: Pick<Player, "carried">): boolean {
  return carried !== null && isPast(carried, LEVITATION.readyAt);
}

/** If it is too heavy to stay there any longer. */
export function isTiring(carried: Carried, foe: Foe | undefined): boolean {
  const { mostSeconds } = isBossFoe(foe) ? BOSS_LEVITATION : LEVITATION;

  return isPast(carried, mostSeconds);
}
