import type { Foe } from "../combat/foe";
import { type GroundPoint, metersBetween } from "../geometry/shapes";
import { landOf } from "../map/lands/lands";
import type { DummySpot } from "../map/training-yard";
import type { Phase } from "../phase";
import { stepsIn } from "../time";

/** One waits for the blows. The other gives them back, to train the guard. */
export type DummyKind = DummySpot["kind"];

export interface Dummy extends Foe {
  readonly kind: DummyKind;
  /** Steps since it noticed somebody. 0 while it waits. */
  readonly strikeSteps: number;
}

/** The turn of the one that strikes: it warns, hits everybody around, and rests. */
export const DUMMY_STRIKE = {
  notices: 2.7,
  landsAt: 0.8,
  seconds: 2.6,
  reach: 2.4,
  damage: 12,
} as const;

const DUMMY_RADIUS = 0.42;

export function placeDummies(phase: Phase): Dummy[] {
  return landOf(phase).dummies.map(({ kind, x, z }, index) => ({
    id: `dummy-${index}`,
    kind,
    x,
    z,
    radius: DUMMY_RADIUS,
    strikeSteps: 0,
  }));
}

export function stepDummy(dummy: Dummy, bodies: readonly GroundPoint[]): Dummy {
  if (dummy.kind === "straw") {
    return dummy;
  }

  const isNoticing = bodies.some((body) => metersBetween(dummy, body) < DUMMY_STRIKE.notices);

  if (dummy.strikeSteps === 0 && !isNoticing) {
    return dummy;
  }

  return { ...dummy, strikeSteps: (dummy.strikeSteps + 1) % stepsIn(DUMMY_STRIKE.seconds) };
}

/** Until the arm of the dummy hits who stands there. Infinity when it is not going to. */
export function stepsUntilStrike(dummy: Dummy, body: GroundPoint): number {
  const steps = stepsIn(DUMMY_STRIKE.landsAt) - dummy.strikeSteps;
  const isComing = dummy.strikeSteps > 0 && steps >= 0;

  return isComing && metersBetween(dummy, body) <= DUMMY_STRIKE.reach ? steps : Infinity;
}

/** If the arm of the dummy comes down in this step. */
export function isStriking({ strikeSteps }: Dummy): boolean {
  return strikeSteps === stepsIn(DUMMY_STRIKE.landsAt);
}

/** If the arm of the dummy hits somebody who stands there in this step. */
export function isHitByDummy(dummy: Dummy, body: GroundPoint): boolean {
  return stepsUntilStrike(dummy, body) === 0;
}
