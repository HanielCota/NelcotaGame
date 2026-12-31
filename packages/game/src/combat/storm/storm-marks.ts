import { type GroundPoint, metersBetween, pointAhead } from "../../geometry/shapes";
import { stopsArrow } from "../../movement/solids";
import { STEP_SECONDS, stepsIn } from "../../time";
import { type Foe, gapTo, gapToWay } from "../foe";
import type { Strike } from "../strikes";
import { DAGGER_FAN, MARK, TRIANGLE_CAGE } from "./storm-skills";

/** How a dagger flies. */
export const DAGGER_FLIGHT = {
  metersPerSecond: 34,
  meters: 25,
  halfWidth: 0.35,
  damage: 25,
} as const;

/** It leaves the hand this far ahead of the body. */
const BIRTH_METERS = 0.5;

/** One dagger of his: on its way, on the ground, or in somebody. He can jump to it all the time. */
export interface StormMark extends GroundPoint {
  readonly id: number;
  readonly heading: number;
  /** Meters that it still flies. 0 for the one that already stopped. */
  readonly metersLeft: number;
  /** Who carries it, or null. */
  readonly foe: string | null;
  /** Steps until it is gone. */
  readonly steps: number;
  /** It hurts who it hits as one of the seven of the fan. */
  readonly isOfFan: boolean;
  /** It hit somebody in this step. */
  readonly isFresh: boolean;
}

export function throwDagger(
  id: number,
  from: GroundPoint,
  heading: number,
  isOfFan: boolean,
): StormMark {
  return {
    id,
    ...pointAhead(from, heading, BIRTH_METERS),
    heading,
    metersLeft: DAGGER_FLIGHT.meters,
    foe: null,
    steps: stepsIn(MARK.lasts),
    isOfFan,
    isFresh: false,
  };
}

/** What the last cut of the combo leaves on somebody, without a dagger that flies. */
export function markFoe(id: number, { id: foe, x, z }: Foe): StormMark {
  const steps = stepsIn(MARK.lasts);

  return { id, x, z, heading: 0, metersLeft: 0, foe, steps, isOfFan: false, isFresh: false };
}

/** Nobody has two marks: the new one takes the place of the old one. The oldest ones leave first. */
export function keepMarks(marks: readonly StormMark[], most: number): readonly StormMark[] {
  const latest = marks.filter(
    ({ foe }, place) => foe === null || !marks.slice(place + 1).some((other) => other.foe === foe),
  );

  return latest.slice(-most);
}

function fly(mark: StormMark, foes: readonly Foe[]): StormMark {
  const meters = Math.min(DAGGER_FLIGHT.metersPerSecond * STEP_SECONDS, mark.metersLeft);
  const from = { x: mark.x, z: mark.z };
  const to = pointAhead(from, mark.heading, meters);
  const [hit] = foes
    .filter((foe) => gapToWay(from, to, foe) <= DAGGER_FLIGHT.halfWidth)
    .toSorted((one, other) => gapTo(from, one) - gapTo(from, other));

  if (hit !== undefined) {
    return { ...mark, x: hit.x, z: hit.z, metersLeft: 0, foe: hit.id, isFresh: true };
  }

  // It stays on this side of a wall, where a body still fits.
  return stopsArrow(to)
    ? { ...mark, metersLeft: 0 }
    : { ...mark, ...to, metersLeft: mark.metersLeft - meters };
}

/** One step of a dagger. Null when its time is over, or who carried it is gone. */
export function stepMark(before: StormMark, foes: readonly Foe[]): StormMark | null {
  const mark = { ...before, steps: before.steps - 1, isFresh: false };

  if (mark.steps <= 0) {
    return null;
  }

  if (mark.foe === null) {
    return mark.metersLeft > 0 ? fly(mark, foes) : mark;
  }

  const carrier = foes.find(({ id }) => id === mark.foe);

  return carrier === undefined ? null : { ...mark, x: carrier.x, z: carrier.z };
}

/** The daggers that hit somebody in this step, as one blow. */
export function landDaggers(marks: readonly StormMark[], foes: readonly Foe[]): Strike | null {
  const fresh = marks.filter(({ isFresh }) => isFresh);
  const [first] = fresh;

  if (first === undefined) {
    return null;
  }

  const { x, z, heading } = first;

  return {
    kind: "markedDagger",
    from: pointAhead({ x, z }, heading, -1),
    to: { x, z },
    hits: fresh.flatMap(({ foe: struck, isOfFan }) => {
      const foe = foes.find(({ id }) => id === struck);
      const damage = isOfFan ? DAGGER_FAN.damage : DAGGER_FLIGHT.damage;

      return foe === undefined ? [] : [{ foe, damage }];
    }),
  };
}

/** Twice the area of a triangle. The sign says to which side it turns. */
function turnOf(one: GroundPoint, two: GroundPoint, three: GroundPoint): number {
  return (two.x - one.x) * (three.z - one.z) - (two.z - one.z) * (three.x - one.x);
}

export type Triangle = readonly [GroundPoint, GroundPoint, GroundPoint];

/** The last three daggers on the ground, when they stand close enough to close a cage. */
export function cageOf(marks: readonly StormMark[]): Triangle | null {
  const [one, two, three] = marks
    .filter(({ foe, metersLeft }) => foe === null && metersLeft === 0)
    .slice(-3)
    .map(({ x, z }) => ({ x, z }));

  if (one === undefined || two === undefined || three === undefined) {
    return null;
  }

  const longest = Math.max(
    metersBetween(one, two),
    metersBetween(two, three),
    metersBetween(three, one),
  );
  const area = Math.abs(turnOf(one, two, three)) / 2;

  return longest <= TRIANGLE_CAGE.longestSide && area >= TRIANGLE_CAGE.leastArea
    ? [one, two, three]
    : null;
}

/** If somebody is inside the cage, or touches one of its sides. */
export function isInCage([one, two, three]: Triangle, foe: Foe): boolean {
  const turns = [turnOf(one, two, foe), turnOf(two, three, foe), turnOf(three, one, foe)];
  const isInside = turns.every((turn) => turn >= 0) || turns.every((turn) => turn <= 0);

  return (
    isInside ||
    gapToWay(one, two, foe) <= 0 ||
    gapToWay(two, three, foe) <= 0 ||
    gapToWay(three, one, foe) <= 0
  );
}
