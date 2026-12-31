import type { Fold } from "./paper-beast";

/** He sits on its back. */
export const OX_FOLD: Fold = {
  meters: 4.2,
  halfWidth: 0.85,
  back: [
    0.5, 0.6, 0.66, 0.7, 0.71, 0.71, 0.71, 0.71, 0.73, 0.81, 0.84, 0.82, 0.75, 0.66, 0.66, 0.67,
    0.68, 0.62, 0.5,
  ],
};

/** How fast its legs go, in radians for each second. */
export const GALLOP = 15;

/** How far it leans ahead and back with each jump, in radians. */
export const ROCKING = 0.09;
