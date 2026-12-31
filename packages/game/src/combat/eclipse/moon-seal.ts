import { type Enemy, isEnemy } from "../../enemies/enemy";
import { stepsIn } from "../../time";
import type { Foe } from "../foe";

/** The seal that the moons leave on who enters their circle. A new one only starts the time again. */
export const MOON_SEAL = { seconds: 4 } as const;

/**
 * What an enemy carries. There is only one in each, whoever put it there. The beam turns the moon
 * into a small eclipse, which waits for the end of the beam to break.
 */
export interface Seal {
  readonly kind: "moon" | "eclipse";
  /** Steps until it is gone. */
  readonly steps: number;
}

export const NEW_SEAL: Seal = { kind: "moon", steps: stepsIn(MOON_SEAL.seconds) };

/** If the crystals follow this one, and the beam breaks its seal. */
export function isSealed(foe: Foe): foe is Enemy {
  return isEnemy(foe) && foe.seal?.kind === "moon";
}

/** The seal after another one. An eclipse that already started goes on to its end. */
export function sealAfter(old: Seal | null, next: Seal): Seal {
  return old?.kind === "eclipse" ? old : next;
}

export function stepSeal(seal: Seal | null): Seal | null {
  return seal === null || seal.steps <= 1 ? null : { ...seal, steps: seal.steps - 1 };
}
