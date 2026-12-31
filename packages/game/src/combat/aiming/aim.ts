import { turnBetween } from "../../geometry/blend";
import {
  type GroundPoint,
  headingTo,
  lengthOf,
  metersBetween,
  pointAhead,
} from "../../geometry/shapes";
import type { Command } from "../../players/command";
import type { HeroKind } from "../../players/hero";
import type { Player } from "../../players/player";
import { ARROWS } from "../bow/arrow-kinds";
import { GOUGE_CUT } from "../engraving/engraving-skills";
import { type Foe, gapTo } from "../foe";
import { lockedFoe } from "./lock";
import { findNextStriker } from "./next-blow";

/** Who is close to the wanted direction attracts the move. */
interface Help {
  readonly meters: number;
  /** To each side of the wanted direction, in radians. */
  readonly angle: number;
  /**
   * Each radian away from the wanted direction counts as this many meters. With more, the direction
   * chooses who is attacked. With less, whoever is closest is.
   */
  readonly metersPerRadian: number;
}

const SWING_HELP: Help = { meters: 3.4, angle: 1.1, metersPerRadian: 2.5 };
const SKILL_HELP: Help = { meters: 9, angle: 1.1, metersPerRadian: 2.5 };

/** An arrow goes far, and an exact pointer needs only a little help with who moves. */
const SHOT_HELP: Help = { ...SKILL_HELP, meters: ARROWS.iceArrow.meters };
const POINTED_SHOT_HELP: Help = { ...SHOT_HELP, angle: 0.14, metersPerRadian: 20 };

/**
 * From the skin of a foe, a pointer this close still points at them. It is hard to follow who runs
 * with the mouse, and they also walk while the command is on its way to the server.
 */
const POINTED_METERS = 1.2;

/** A skill that takes only one of them forgives more, because it is wasted on nobody. */
const POINTED_SKILL_METERS = 2.6;

/** With nobody near and nothing pointed, what comes from the sky falls this far ahead. */
const PLACE_AHEAD = 4;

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
  return lengthOf(walk.x, walk.z) < SHORTEST_WALK ? null : Math.atan2(walk.x, walk.z);
}

/** Where a place is, or null when it is under the feet, which is no direction. */
export function headingTowards(from: GroundPoint, place: GroundPoint): number | null {
  const isUnderTheFeet = metersBetween(from, place) < SHORTEST_POINT;

  return isUnderTheFeet ? null : headingTo(from, place);
}

function pointedHeading(player: Body, { target }: Command): number | null {
  return target === null ? null : headingTowards(player, target);
}

/** Who is close and near the wanted direction. Without a direction, who is closest. */
function closestFoe(
  player: Body,
  foes: readonly Foe[],
  wanted: number | null,
  { meters, angle, metersPerRadian }: Help,
): Foe | undefined {
  let best: Foe | undefined;
  let bestCost = Number.POSITIVE_INFINITY;

  for (const foe of foes) {
    const gap = gapTo(player, foe);
    const turn = wanted === null ? 0 : Math.abs(turnBetween(wanted, headingTo(player, foe)));
    const cost = gap + turn * metersPerRadian;

    if (gap < meters && turn <= angle && cost < bestCost) {
      best = foe;
      bestCost = cost;
    }
  }

  return best;
}

/** Who is under the pointer, when an attack that goes this far gets to them. */
function pointedFoe(
  player: Body,
  foes: readonly Foe[],
  { target }: Command,
  { meters, slack = POINTED_METERS }: { meters: number; slack?: number },
): Foe | undefined {
  if (target === null) {
    return undefined;
  }

  return foes
    .filter((foe) => gapTo(target, foe) <= slack && gapTo(player, foe) < meters)
    .toSorted((one, other) => gapTo(target, one) - gapTo(target, other))[0];
}

/** Without a pointer, who walks away from a foe still attacks them when nobody is on the way. */
function foeWithoutPointer(
  player: Body,
  foes: readonly Foe[],
  command: Command,
  help: Help,
): Foe | undefined {
  return (
    closestFoe(player, foes, walkHeading(command), help) ?? closestFoe(player, foes, null, help)
  );
}

/** Where a swing goes when nobody attracts it, or null when nothing says it. */
function swingHeading(player: Body, command: Command): number | null {
  return pointedHeading(player, command) ?? walkHeading(command);
}

/**
 * A swing goes to who is pointed at, or turns by itself to who is near the wanted direction. Who
 * points with nothing and stands still has no wanted direction, and then any side will do. With a
 * locked aim it never turns to anybody else, even when nobody else is that far.
 */
function foeOfSwing(player: Body, command: Command, foes: readonly Foe[]): Foe | undefined {
  return (
    lockedFoe(command, foes) ??
    pointedFoe(player, foes, command, SWING_HELP) ??
    closestFoe(player, foes, swingHeading(player, command), SWING_HELP)
  );
}

export function aimSwing(player: Body, command: Command, foes: readonly Foe[]): Aim {
  const foe = foeOfSwing(player, command, foes);

  if (foe === undefined) {
    return { heading: swingHeading(player, command) ?? player.heading, gap: null };
  }

  const gap = gapTo(player, foe);

  return { heading: headingTo(player, foe), gap: gap < SWING_HELP.meters ? gap : null };
}

/** How far the common attack of each one gets: a swing goes with its step forward. */
const ATTACK_METERS: Record<HeroKind, number> = {
  swordswoman: SWING_HELP.meters,
  iceArcher: SHOT_HELP.meters,
  vampireMaid: SWING_HELP.meters,
  eclipseMage: ARROWS.astralDart.meters,
  bonfireMage: ARROWS.spark.meters,
  engraver: GOUGE_CUT.reach,
  leafSwordsman: SWING_HELP.meters,
  stormRunner: SWING_HELP.meters,
};

/** If the common attack flies. It is not always so for who changes what they hold. */
function isThrowing({ form }: Pick<Player, "form">): boolean {
  return form !== null && form.stage !== "katana";
}

/** If an attack that starts now would get to the foe. */
export function canAttackReach(from: Pick<Player, "x" | "z" | "hero" | "form">, foe: Foe): boolean {
  const meters = isThrowing(from) ? ARROWS.leafWave.meters : ATTACK_METERS[from.hero];

  return gapTo(from, foe) < meters;
}

/** Who a shot follows. A locked aim follows only its foe, wherever they are. */
function foeOfShot(player: Body, command: Command, foes: readonly Foe[]): Foe | undefined {
  const pointed = pointedHeading(player, command);
  const locked = lockedFoe(command, foes);

  if (locked !== undefined) {
    return locked;
  }

  if (pointed === null) {
    return foeWithoutPointer(player, foes, command, SHOT_HELP);
  }

  return (
    pointedFoe(player, foes, command, POINTED_SHOT_HELP) ??
    closestFoe(player, foes, pointed, POINTED_SHOT_HELP)
  );
}

type FindFoe = (player: Body, command: Command, foes: readonly Foe[]) => Foe | undefined;

const FOE_OF_ATTACK: Record<HeroKind, FindFoe> = {
  swordswoman: foeOfSwing,
  iceArcher: foeOfShot,
  vampireMaid: foeOfSwing,
  eclipseMage: foeOfShot,
  bonfireMage: foeOfShot,
  engraver: foeOfSwing,
  leafSwordsman: foeOfSwing,
  stormRunner: foeOfSwing,
};

/** Who a common attack that starts now would get to, or null when it would go to nobody. */
export function foeOfAttack(
  player: Body & Pick<Player, "hero" | "form">,
  command: Command,
  foes: readonly Foe[],
): Foe | null {
  const find = isThrowing(player) ? foeOfShot : FOE_OF_ATTACK[player.hero];
  const foe = find(player, command, foes);

  return foe !== undefined && canAttackReach(player, foe) ? foe : null;
}

/** A shot goes to who is pointed at, to who is almost in the way, or exactly to the pointer. */
export function aimShot(player: Body, command: Command, foes: readonly Foe[]): number {
  const pointed = pointedHeading(player, command);
  const foe = foeOfShot(player, command, foes);

  return foe === undefined
    ? (pointed ?? walkHeading(command) ?? player.heading)
    : headingTo(player, foe);
}

/** The skills obey the pointer. Only without one they look for somebody. */
export function aimSkill(player: Body, command: Command, foes: readonly Foe[]): number {
  const pointed = pointedHeading(player, command);

  if (pointed !== null) {
    return pointed;
  }

  const foe = foeWithoutPointer(player, foes, command, SKILL_HELP);

  return foe === undefined ? (walkHeading(command) ?? player.heading) : headingTo(player, foe);
}

/**
 * A dash is also the way out of a fight, so it never turns back to who somebody walks away from. A
 * locked aim cannot point to the way out, and then only the walk says it.
 */
export function aimDash(player: Body, command: Command, foes: readonly Foe[]): number {
  const wanted = walkHeading(command);

  const locked = lockedFoe(command, foes);
  const isPointing = locked === undefined && pointedHeading(player, command) !== null;

  if (wanted === null || isPointing) {
    return aimSkill(player, command, foes);
  }

  const foe = closestFoe(player, locked === undefined ? foes : [locked], wanted, SKILL_HELP);

  return foe === undefined ? wanted : headingTo(player, foe);
}

/** A guard turns to the blow that is coming, even from behind. Without one it obeys the pointer. */
export function aimGuard(player: Body, command: Command, foes: readonly Foe[]): number {
  const striker = findNextStriker(player, foes);
  const heading = striker === null ? null : headingTowards(player, striker);

  return heading ?? aimSkill(player, command, foes);
}

/** The one that a skill takes, and not a place: who is locked or pointed at. Without a pointer, who is near. */
export function aimFoe(
  player: Body,
  command: Command,
  foes: readonly Foe[],
  meters: number,
): Foe | undefined {
  const near = foes.filter((foe) => gapTo(player, foe) < meters);
  const locked = lockedFoe(command, near);

  if (locked !== undefined) {
    return locked;
  }

  const help = { ...SKILL_HELP, meters };

  return command.target === null
    ? foeWithoutPointer(player, near, command, help)
    : pointedFoe(player, near, command, { ...help, slack: POINTED_SKILL_METERS });
}

/** What comes from the sky needs a place, and not only a direction. */
export function aimPlace(
  player: Body,
  command: Command,
  foes: readonly Foe[],
  farthest: number,
): GroundPoint {
  const place =
    command.target ??
    foeWithoutPointer(player, foes, command, SKILL_HELP) ??
    pointAhead(player, walkHeading(command) ?? player.heading, PLACE_AHEAD);
  const meters = metersBetween(player, place);

  return pointAhead(player, headingTo(player, place), Math.min(meters, farthest));
}
