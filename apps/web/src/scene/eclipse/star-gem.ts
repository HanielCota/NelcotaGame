import { type BufferGeometry, type Group, Matrix4 } from "three";

import { createCrystals } from "../ice/crystal";
import { createHardIce } from "../ice/ice-paint";
import { ECLIPSE } from "./eclipse-paint";

const SIDES = [0, 1, 2, 3] as const;

/** The same steps of light as the ice, in violet. */
const AMETHYST = { ...ECLIPSE, blue: ECLIPSE.violet };

const LYING = new Matrix4().makeRotationX(Math.PI / 2);

/** An amethyst with four smaller points around it. It looks to +Z, as every arrow of this world. */
function createGemShape(): BufferGeometry {
  return createCrystals(
    [
      { radius: 0.13, height: 0.95, up: -0.35, foot: 0.08, shoulder: 0.42, sides: 6 },
      ...SIDES.map((side) => ({
        radius: 0.05,
        height: 0.34,
        angle: (side * Math.PI) / 2,
        away: 0.05,
        up: 0.02,
        lean: 1.9, // a little to the back
        sides: 4,
        foot: 0.5,
        shoulder: 0.4,
      })),
    ],
    LYING,
  );
}

/** Copies of it share the paint, which is slow to prepare. */
export function createStarGem(): Group {
  return createHardIce(createGemShape(), { isOverNight: true, tones: AMETHYST });
}
