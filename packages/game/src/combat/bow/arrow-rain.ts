import type { GroundPoint } from "../../geometry/shapes";
import type { HeroKind } from "../../players/hero";
import { stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";

export type RainKind = "arrowRain" | "iceRain";

interface RainLook {
  /** When the first arrows arrive. */
  readonly fallsAt: number;
  readonly secondsPerHit: number;
  readonly lastHitAt: number;
  readonly seconds: number;
  readonly reach: number;
  readonly damage: number;
}

/** Counted from when the arrows left the bow, on their way up. */
export const RAINS = {
  arrowRain: {
    fallsAt: 0.45,
    secondsPerHit: 0.4,
    lastHitAt: 2.45,
    seconds: 2.7,
    reach: 2.7,
    damage: 6,
  },
  /** Everything falls at once. The ice stays on the ground for a while, and hurts nobody anymore. */
  iceRain: {
    fallsAt: 0.5,
    secondsPerHit: 0.5,
    lastHitAt: 0.5,
    seconds: 3,
    reach: 3.4,
    damage: 26,
  },
} as const satisfies Record<RainKind, RainLook>;

/** What the arrows that somebody sends to the sky do when they come down. The swords send none. */
export function rainOf(hero: HeroKind): RainKind {
  return hero === "iceArcher" ? "iceRain" : "arrowRain";
}

/** Arrows that fall on one place for a while. */
export interface ArrowRain extends GroundPoint {
  readonly id: string;
  /** Who shot them. */
  readonly owner: string;
  readonly kind: RainKind;
  readonly steps: number;
}

/** Null when it is over. */
export function stepArrowRain(rain: ArrowRain): ArrowRain | null {
  const steps = rain.steps + 1;

  return steps >= stepsIn(RAINS[rain.kind].seconds) ? null : { ...rain, steps };
}

/** It hurts who is under it, always at the same pace. */
export function landArrowRain(rain: ArrowRain, foes: readonly Foe[]): Strike | null {
  const { fallsAt, secondsPerHit, lastHitAt, reach, damage } = RAINS[rain.kind];
  const since = rain.steps - stepsIn(fallsAt);
  const isHitting =
    since >= 0 && since % stepsIn(secondsPerHit) === 0 && rain.steps <= stepsIn(lastHitAt);

  if (!isHitting) {
    return null;
  }

  const here = { x: rain.x, z: rain.z };

  return {
    kind: rain.kind,
    from: here,
    to: here,
    hits: foes.filter((foe) => gapTo(rain, foe) <= reach).map((foe) => ({ foe, damage })),
  };
}
