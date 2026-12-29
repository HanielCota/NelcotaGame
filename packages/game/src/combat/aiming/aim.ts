import { turnBetween } from "../../geometry/blend";
import { type GroundPoint, headingTo, pointAhead } from "../../geometry/shapes";
import type { Command } from "../../players/command";
import type { Player } from "../../players/player";
import { type Foe, gapTo } from "../foe";
import { SKY_SWORD } from "../skills";
import { findNextStriker } from "./next-blow";

/** Who is close to the wanted direction attracts the move. */
interface Help {
  readonly meters: number;
  /** To each side of the wanted direction, in radians. */
  readonly angle: number;
}

const SWING_HELP: Help = { meters: 3.4, angle: 1.1 };
const SKILL_HELP: Help = { meters: 9, angle: 1.1 };

/** With nobody near and nothing pointed, the sword of the sky falls this far ahead. */
const SKY_SWORD_AHEAD = 4;

const SHORTEST_WALK = 0.05;
const SHORTEST_POINT = 0.05;

export interface Aim {
  readonly heading: number;
  /** Meters to the skin of who will take the blow, or null when nobody is near. */
  readonly gap: number | null;
}

/** Who is about to do something, and to where they look. */
type Body = Pick<Player, "x" | "z" | "heading">;

/** Where somebody asks to go, or null when they stand still. */
export function walkHeading({ walk }: Command): number | null {
  return Math.hypot(walk.x, walk.z) < SHORTEST_WALK ? null : Math.atan2(walk.x, walk.z);
}

/** Where a place is, or null when it is under the feet, which is no direction. */
export function headingTowards(from: GroundPoint, place: GroundPoint): number | null {
  const isUnderTheFeet = Math.hypot(place.x - from.x, place.z - from.z) < SHORTEST_POINT;

  return isUnderTheFeet ? null : headingTo(from, place);
}

function pointedHeading(player: Body, { target }: Command): number | null {
  return target === null ? null : headingTowards(player, target);
}

function closestFoe(
  player: Body,
  foes: readonly Foe[],
  wanted: number | null,
  { meters, angle }: Help,
): Foe | undefined {
  return foes
    .filter((foe) => gapTo(player, foe) < meters)
    .filter(
      (foe) => wanted === null || Math.abs(turnBetween(wanted, headingTo(player, foe))) <= angle,
    )
    .toSorted((one, other) => gapTo(player, one) - gapTo(player, other))[0];
}

/**
 * A swing turns by itself to who is near the wanted direction. Who points with nothing and stands
 * still has no wanted direction, and then any side will do.
 */
export function aimSwing(player: Player, command: Command, foes: readonly Foe[]): Aim {
  const wanted = pointedHeading(player, command) ?? walkHeading(command);
  const foe = closestFoe(player, foes, wanted, SWING_HELP);

  if (foe === undefined) {
    return { heading: wanted ?? player.heading, gap: null };
  }

  return { heading: headingTo(player, foe), gap: gapTo(player, foe) };
}

/** If a swing that starts now, with its step forward, would get to the foe. */
export function canSwingReach(from: GroundPoint, foe: Foe): boolean {
  return gapTo(from, foe) < SWING_HELP.meters;
}

/** The skills obey the pointer. Only without one they look for somebody. */
export function aimSkill(player: Body, command: Command, foes: readonly Foe[]): number {
  const pointed = pointedHeading(player, command);

  if (pointed !== null) {
    return pointed;
  }

  const wanted = walkHeading(command);
  const foe = closestFoe(player, foes, wanted, SKILL_HELP);

  return foe === undefined ? (wanted ?? player.heading) : headingTo(player, foe);
}

/** A guard turns to the blow that is coming, even from behind. Without one it obeys the pointer. */
export function aimGuard(player: Body, command: Command, foes: readonly Foe[]): number {
  const striker = findNextStriker(player, foes);
  const heading = striker === null ? null : headingTowards(player, striker);

  return heading ?? aimSkill(player, command, foes);
}

/** The sword of the sky needs a place, and not only a direction. */
export function aimSkySword(player: Body, command: Command, foes: readonly Foe[]): GroundPoint {
  const wanted = walkHeading(command);
  const place =
    command.target ??
    closestFoe(player, foes, wanted, SKILL_HELP) ??
    pointAhead(player, wanted ?? player.heading, SKY_SWORD_AHEAD);
  const meters = Math.hypot(place.x - player.x, place.z - player.z);

  return pointAhead(player, headingTo(player, place), Math.min(meters, SKY_SWORD.farthest));
}
