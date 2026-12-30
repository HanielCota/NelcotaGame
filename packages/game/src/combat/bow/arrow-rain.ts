import type { GroundPoint } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";

/**
 * Counted from when the arrows left the bow, on their way up. Everything falls at once. The ice stays
 * on the ground for a while, and hurts nobody anymore.
 */
export const ICE_RAIN = { fallsAt: 0.5, seconds: 3, reach: 3.4, damage: 26 } as const;

/** Arrows that fall together on one place. */
export interface ArrowRain extends GroundPoint {
  readonly id: string;
  /** Who shot them. */
  readonly owner: string;
  readonly steps: number;
}

/** Null when it is over. */
export function stepArrowRain(rain: ArrowRain): ArrowRain | null {
  const steps = rain.steps + 1;

  return steps >= stepsIn(ICE_RAIN.seconds) ? null : { ...rain, steps };
}

/** It hurts who is under it, once. */
export function landArrowRain(rain: ArrowRain, foes: readonly Foe[]): Strike | null {
  const { fallsAt, reach, damage } = ICE_RAIN;

  if (rain.steps !== stepsIn(fallsAt)) {
    return null;
  }

  const here = { x: rain.x, z: rain.z };

  return {
    kind: "iceRain",
    from: here,
    to: here,
    hits: foes.filter((foe) => gapTo(rain, foe) <= reach).map((foe) => ({ foe, damage })),
  };
}
