import { type GroundPoint, metersBetween } from "@nelcota/game";

/** The oldest one gives its place to the next. */
export const STAINS = 18;

const STAIN_SECONDS = 3;
const METERS_BETWEEN = 0.7;
const SECONDS_BETWEEN = 0.8; // when somebody only stands there

/** A drop that reached the ground. */
export interface Stain extends GroundPoint {
  readonly id: number;
  /** From 0, just fallen, to 1, gone. */
  readonly age: number;
}

/** Remembers where somebody bled. It goes on after the cut closes, until the last one is gone. */
export function createStains(): (
  walker: GroundPoint,
  isBleeding: boolean,
  seconds: number,
) => readonly Stain[] {
  let stains: Stain[] = [];
  let next = 0;
  let last: GroundPoint | null = null;
  let secondsSince = 0;

  function isTime(walker: GroundPoint): boolean {
    return (
      last === null ||
      secondsSince >= SECONDS_BETWEEN ||
      metersBetween(last, walker) >= METERS_BETWEEN
    );
  }

  return ({ x, z }, isBleeding, seconds) => {
    secondsSince += seconds;

    if (isBleeding || stains.length > 0) {
      stains = stains
        .map((stain) => ({ ...stain, age: stain.age + seconds / STAIN_SECONDS }))
        .filter(({ age }) => age < 1);
    }

    if (!isBleeding) {
      last = null;

      return stains;
    }

    if (isTime({ x, z })) {
      stains = [...stains, { id: next, x, z, age: 0 }].slice(-STAINS);
      next += 1;
      last = { x, z };
      secondsSince = 0;
    }

    return stains;
  };
}
