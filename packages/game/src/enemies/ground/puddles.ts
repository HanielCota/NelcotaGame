import { type GroundPoint, metersBetween } from "../../geometry/shapes";
import { stepsIn } from "../../time";

/** Mud that stays on the ground, and poisons who steps on it. */
export const PUDDLE = {
  radius: 1.5,
  /** When it bursts, it also reaches who is beside it. */
  burstRadius: 2.5,
  lastsSeconds: 12,
  /** With one more, the oldest dries. */
  most: 6,
} as const;

export interface Puddle extends GroundPoint {
  readonly id: string;
  /** Who left it. */
  readonly foe: string;
  /** Since it touched the ground. */
  readonly steps: number;
}

export function isOnMud(body: GroundPoint, puddles: readonly Puddle[]): boolean {
  return puddles.some((puddle) => metersBetween(puddle, body) <= PUDDLE.radius);
}

/** The newest ones, as many as the ground holds. */
export function keepFreshest(puddles: readonly Puddle[]): readonly Puddle[] {
  return puddles.slice(-PUDDLE.most);
}

/** One step later, without the ones that dried. */
export function dryPuddles(puddles: readonly Puddle[]): readonly Puddle[] {
  return puddles
    .map((puddle) => ({ ...puddle, steps: puddle.steps + 1 }))
    .filter(({ steps }) => steps < stepsIn(PUDDLE.lastsSeconds));
}
