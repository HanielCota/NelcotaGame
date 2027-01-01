import { type GroundPoint, headingTo, metersBetween, pointAhead } from "../../geometry/shapes";
import type { AilmentKind } from "../../players/vitals/ailments";
import { type Lane, lane, type Shape } from "./shape";

/** From where to where an attack goes. */
export interface Aim {
  readonly from: GroundPoint;
  readonly target: GroundPoint;
  /** Where its mud was when this was announced, for who makes it burst. */
  readonly spots?: readonly GroundPoint[];
}

/** A body, or a crack, that goes along a straight way and hurts who is on it when it passes. */
export interface Run {
  /** All of it, and not only the piece of one blow. */
  readonly way: Lane;
  readonly startsAt: number;
  readonly seconds: number;
}

/** What stays on the ground after a blow: a nut that blows up under who comes close, a rock, or mud. */
export type LeftKind = "mine" | "rock" | "puddle";

/** One blow of an attack. The times are in seconds since the attack left. */
export interface Zone {
  readonly shape: Shape;
  readonly landsAt: number;
  /** The mark is on the ground for this long. Infinity is since the attack was announced. */
  readonly warns: number;
  /** Compared with the damage of the enemy. */
  readonly share: number;
  /** Something flies from the hands of the enemy to its middle. */
  readonly isThrown: boolean;
  /** What stays in its middle, or null. */
  readonly leaves: LeftKind | null;
  /** The run that this blow is a piece of. Its pieces share the same one, so they are seen as one. */
  readonly run: Run | null;
}

/** What the body does while its attack happens. */
export type Motion =
  | { readonly kind: "still" }
  /** Over everything, to the target. */
  | { readonly kind: "leap"; readonly meters: number; readonly seconds: number }
  /** Along the ground and past the target, until something stops it. It may come back. */
  | {
      readonly kind: "charge";
      readonly seconds: number;
      readonly beyond: number;
      readonly farthest: number;
      readonly backAt: number | null;
    }
  /** Up and down in the same place, once for each landing. Each jump is higher. */
  | { readonly kind: "jumps"; readonly meters: number; readonly landings: readonly number[] };

/** Health for who stands around, as a share of all the health of each one. */
export interface Mend {
  readonly meters: number;
  readonly share: number;
}

export interface AttackTraits {
  /** From how far it starts. */
  readonly nearest: number;
  readonly farthest: number;
  /** The first marks warn for this long before the attack leaves. */
  readonly windupSeconds: number;
  /** From when it leaves until the enemy rests. */
  readonly seconds: number;
  /** How many times in a row, each one with its own warning and aim. */
  readonly repeats: number;
  readonly motion: Motion;
  /** What it leaves on who it hurts, when it is one of the special ones. */
  readonly ailment?: AilmentKind;
  /** What it gives back when it leaves, for the one attack that hurts nobody. */
  readonly heals?: Mend;
  /** When its body hits a rock, the rock breaks and it sees stars for this long. */
  readonly crashSeconds?: number;
  /** Who has a rock between them and the enemy is safe. */
  readonly stopsAtRocks?: true;
  /** Takes this share of the most health of each person, and not the usual damage. */
  readonly healthShare?: { readonly first: number; readonly later: number };
  /** It bursts the mud of the enemy, so without any on the ground it does not come. */
  readonly needsMud?: true;
  /** Who is already poisoned also loses some of the health that they can have. */
  readonly sapsPoisoned?: true;
  /** In a great moment, it goes to one person after another, and not to the middle of the place. */
  readonly isHunt?: true;
  readonly zones: (aim: Aim) => Zone[];
}

export const STILL: Motion = { kind: "still" };

const BLOW = { warns: Infinity, share: 1, isThrown: false, leaves: null, run: null } as const;

/** A blow that lands at this moment. */
export function land(landsAt: number, shape: Shape, more: Partial<Zone> = {}): Zone {
  return { ...BLOW, landsAt, shape, ...more };
}

export function headingOf({ from, target }: Aim): number {
  return headingTo(from, target);
}

/** As many points as asked, one beside the other in a circle around another one. */
export function pointsAround(
  middle: GroundPoint,
  { count, meters, heading }: { count: number; meters: number; heading: number },
): GroundPoint[] {
  return Array.from({ length: count }, (_, index) =>
    pointAhead(middle, heading + (index / count) * Math.PI * 2, meters),
  );
}

/** A charge hurts each piece of its way when the body passes there. */
const PIECE_METERS = 2.2;

export function runOver(
  { from, target }: Aim,
  {
    halfWidth,
    startsAt,
    seconds,
    share = 1,
  }: {
    halfWidth: number;
    startsAt: number;
    seconds: number;
    share?: number;
  },
): Zone[] {
  const heading = headingTo(from, target);
  const meters = Math.max(metersBetween(from, target), PIECE_METERS);
  const pieces = Math.ceil(meters / PIECE_METERS);
  const run: Run = { way: lane(from, heading, { meters, halfWidth }), startsAt, seconds };

  return Array.from({ length: pieces }, (_, index) =>
    land(
      startsAt + (seconds * (index + 1)) / pieces,
      lane(pointAhead(from, heading, (meters / pieces) * index), heading, {
        meters: meters / pieces,
        halfWidth,
      }),
      { share, run },
    ),
  );
}
