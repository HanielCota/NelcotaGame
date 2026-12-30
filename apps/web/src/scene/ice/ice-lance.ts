import { type BufferGeometry, Matrix4 } from "three";

import { createCrystals } from "./crystal";

const FEATHERS = [0, 1, 2] as const;

export const LANCE_METERS = 1.3;

/** An arrow made only of ice. It starts at the origin and goes up, unless something turns it. */
export function createLanceShape(turn?: Matrix4): BufferGeometry {
  return createCrystals(
    [
      { radius: 0.042, height: 1, foot: 0.7, shoulder: 0.9, sides: 5 },
      // The head is wide, to be seen from far, and longer to the front than to the back.
      { radius: 0.13, height: 0.62, up: LANCE_METERS - 0.62, foot: 0.12, shoulder: 0.3, sides: 6 },
      ...FEATHERS.map((feather) => ({
        radius: 0.05,
        height: 0.36,
        angle: (feather * Math.PI * 2) / 3,
        away: 0.02,
        up: 0.3,
        lean: 2.65, // to the back
        sides: 4,
        foot: 0.3,
        shoulder: 0.55,
      })),
    ],
    turn,
  );
}

/** Its point looks to +Z, as every arrow of this world. */
export function createLyingLance(): BufferGeometry {
  return createLanceShape(new Matrix4().makeRotationX(Math.PI / 2));
}
