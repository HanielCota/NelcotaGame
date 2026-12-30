import type { ComboStep } from "../skills";
import type { ArrowKind } from "./arrow-kinds";

/** What the ice does, in seconds and meters. The gestures of the bow are in `bow-skills.ts`. */

/** The arrow of each shot of the combo. All of them slow who they hit. */
export const ICE_SHOTS = [
  "iceArrow",
  "iceArrow",
  "strongIceArrow",
] as const satisfies readonly ArrowKind[] & { readonly [Step in ComboStep]: ArrowKind };

/** Many arrows, one right after the other, that follow the pointer while they leave. */
export const ICE_VOLLEY = {
  startsAt: 0.2,
  secondsPerArrow: 0.05,
  arrows: 20,
  /** To each side of where the body looks, in radians. */
  spread: 0.09,
  /** From here on, a roll or another skill may end it. The arrows that did not leave are lost. */
  cutAt: 0.4,
  restsAt: 1.18,
  seconds: 1.4,
  wait: 8,
} as const;

/** A jump back that leaves ice in the place that it left, for who came too close. */
export const FROST_LEAP = {
  seconds: 0.72,
  leavesAt: 0.08,
  freezesAt: 0.12,
  landsAt: 0.52,
  restsAt: 0.56,
  meters: 4.5,
  reach: 2.8,
  damage: 14,
  /** Nothing hurts while the body is in the air. */
  safeSeconds: 0.46,
  wait: 9,
} as const;

/** The arrow of the winter breaks the ice, and hurts this many times more who is frozen. */
export const SHATTER = 1.6;
