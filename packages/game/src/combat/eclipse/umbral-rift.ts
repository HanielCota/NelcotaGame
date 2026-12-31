import type { GroundPoint } from "../../geometry/shapes";
import type { Player } from "../../players/player";
import { stepsIn } from "../../time";
import { startedMove } from "../action";
import { type Foe, gapTo } from "../foe";
import type { Strike, StrikeKind } from "../strikes";

/** The hole that stays where the mage was, counted from when she leaves. */
export const UMBRAL_RIFT = {
  reach: 2.5,
  /** Each pulse hurts who is inside. */
  pulses: 4,
  secondsPerPulse: 0.5,
  damage: 6,
  /** How fast it pulls who is not a boss, and how close to its middle. */
  metersPerSecond: 2,
  closestMeters: 0.4,
  /** After the last pulse it takes everything in, and then it bursts once, this much later. */
  implodesAfter: 0.2,
  implosionDamage: 12,
  /** From the last pulse to when it is gone. */
  closingSeconds: 0.45,
} as const;

const PULSE_STEPS = stepsIn(UMBRAL_RIFT.secondsPerPulse);
const LAST_PULSE_STEP = UMBRAL_RIFT.pulses * PULSE_STEPS;
const IMPLOSION_STEP = LAST_PULSE_STEP + stepsIn(UMBRAL_RIFT.implodesAfter);
const LAST_STEP = LAST_PULSE_STEP + stepsIn(UMBRAL_RIFT.closingSeconds);

export interface UmbralRift extends GroundPoint {
  readonly id: string;
  /** Who opened it. */
  readonly owner: string;
  readonly steps: number;
}

/** Where a hole opens in this step, or null. */
export function openedRift({ action }: Pick<Player, "action">): GroundPoint | null {
  return action.kind === "umbralStep" && startedMove(action) !== null ? action.from : null;
}

/** Null when it is over. */
export function stepUmbralRift(rift: UmbralRift): UmbralRift | null {
  const steps = rift.steps + 1;

  return steps >= LAST_STEP ? null : { ...rift, steps };
}

export function isPulling({ steps }: UmbralRift): boolean {
  return steps <= IMPLOSION_STEP;
}

/** What the hole does in this step, and how much it hurts. */
function blowAt(steps: number): { kind: StrikeKind; damage: number } | null {
  if (steps === IMPLOSION_STEP) {
    return { kind: "riftImplosion", damage: UMBRAL_RIFT.implosionDamage };
  }

  return steps > 0 && steps <= LAST_PULSE_STEP && steps % PULSE_STEPS === 0
    ? { kind: "riftPulse", damage: UMBRAL_RIFT.damage }
    : null;
}

/** Tells the page about each pulse and about the implosion, even when nobody is inside. */
export function landRift(rift: UmbralRift, foes: readonly Foe[]): Strike | null {
  const { x, z, steps } = rift;
  const blow = blowAt(steps);

  if (blow === null) {
    return null;
  }

  return {
    kind: blow.kind,
    from: { x, z },
    to: { x, z },
    hits: foes
      .filter((foe) => gapTo(rift, foe) <= UMBRAL_RIFT.reach)
      .map((foe) => ({ foe, damage: blow.damage })),
  };
}
