import { floorHeightAt, FROST_LEAP, type GroundPoint } from "@nelcota/game";
import type { Object3D } from "three";

import { createIceField } from "./ice-field";

/** As long as the enemies stay inside the ice. */
const LASTS = 1.4;

export interface FrostNova {
  object: Object3D;
  burst: (place: GroundPoint) => void;
  show: (seconds: number) => void;
}

/** The ice that a leap leaves in the place where it started. */
export function createFrostNova(): FrostNova {
  const field = createIceField(FROST_LEAP.reach);
  let seconds = LASTS;

  return {
    object: field.object,
    burst({ x, z }) {
      seconds = 0;
      field.object.position.set(x, floorHeightAt({ x, z }), z);
    },
    show(passed) {
      field.show({ seconds, lasts: LASTS });
      seconds += passed;
    },
  };
}
