import { clamp, lerp } from "../../geometry/blend";
import type { GroundPoint } from "../../geometry/shapes";
import { stepsIn } from "../../time";
import { type Foe, gapTo } from "../foe";
import type { Strike } from "../strikes";

/** The giant sword that answers the call, counted from the call. */
export const FALLING_SWORD = {
  landsAt: 0.5,
  /** When it starts to come apart, and when it is gone. */
  partsAt: 1.75,
  seconds: 2.4,
  /** Hurts who is this close to where it lands. */
  reach: 3.6,
  /** Who is under the blade takes everything. From here to the edge the blow gets weaker. */
  coreRadius: 1.3,
  coreDamage: 110,
  edgeDamage: 50,
} as const;

export interface FallingSword extends GroundPoint {
  readonly id: string;
  readonly owner: string;
  readonly steps: number;
}

/** How much something that falls hurts, and where. */
interface FallingBlow {
  readonly reach: number;
  readonly coreRadius: number;
  readonly coreDamage: number;
  readonly edgeDamage: number;
}

/** The damage of what falls from the sky on who is this far from its middle. */
export function damageFromCore(
  gap: number,
  { reach, coreRadius, coreDamage, edgeDamage }: FallingBlow,
): number {
  const away = clamp((gap - coreRadius) / (reach - coreRadius), 0, 1);

  return Math.round(lerp(coreDamage, edgeDamage, away));
}

/** Null when it is gone. */
export function stepFallingSword(sword: FallingSword): FallingSword | null {
  const steps = sword.steps + 1;

  return steps >= stepsIn(FALLING_SWORD.seconds) ? null : { ...sword, steps };
}

export function landFallingSword(sword: FallingSword, foes: readonly Foe[]): Strike | null {
  if (sword.steps !== stepsIn(FALLING_SWORD.landsAt)) {
    return null;
  }

  const here = { x: sword.x, z: sword.z };

  return {
    kind: "skySword",
    from: here,
    to: here,
    hits: foes
      .map((foe) => ({ foe, gap: gapTo(sword, foe) }))
      .filter(({ gap }) => gap <= FALLING_SWORD.reach)
      .map(({ foe, gap }) => ({ foe, damage: damageFromCore(gap, FALLING_SWORD) })),
  };
}
