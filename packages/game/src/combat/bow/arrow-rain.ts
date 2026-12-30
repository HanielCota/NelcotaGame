import type { GroundPoint } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";

/** Counted from when the arrows left the bow, on their way up. */
export const RAIN = {
  /** When the first ones arrive. */
  fallsAt: 0.45,
  secondsPerHit: 0.4,
  lastHitAt: 2.45,
  seconds: 2.7,
  reach: 2.7,
  damage: 6,
} as const;

/** Arrows that fall on one place for a while. */
export interface ArrowRain extends GroundPoint {
  readonly id: string;
  /** Who shot them. */
  readonly owner: string;
  readonly steps: number;
}

/** Null when it is over. */
export function stepArrowRain(rain: ArrowRain): ArrowRain | null {
  const steps = rain.steps + 1;

  return steps >= stepsIn(RAIN.seconds) ? null : { ...rain, steps };
}

/** It hurts who is under it again and again, always at the same pace. */
export function landArrowRain(rain: ArrowRain, foes: readonly Foe[]): Strike | null {
  const since = rain.steps - stepsIn(RAIN.fallsAt);
  const isHitting =
    since >= 0 &&
    since % stepsIn(RAIN.secondsPerHit) === 0 &&
    rain.steps <= stepsIn(RAIN.lastHitAt);

  if (!isHitting) {
    return null;
  }

  const here = { x: rain.x, z: rain.z };

  return {
    kind: "arrowRain",
    from: here,
    to: here,
    hits: foes
      .filter((foe) => gapTo(rain, foe) <= RAIN.reach)
      .map((foe) => ({ foe, damage: RAIN.damage })),
  };
}
