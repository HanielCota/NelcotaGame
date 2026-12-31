import type { GroundPoint } from "@nelcota/game";
import { type Material, Mesh } from "three";
import { attribute } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGroundCloth } from "../skills/reach/ground-cloth";

const CELLS = 18;

/** Where each point of the drawing is, from -1 to 1 on both sides. The north is up. */
export const discSpot = attribute<"vec2">("place", "vec2");

export interface GroundDisc {
  /** It stays at the origin: its points already are where they should be in the world. */
  object: Mesh;
  /** Lies down over the hills of this place, unless it is already there. */
  lay: (middle: GroundPoint) => void;
}

/** A round drawing that follows the ground, so a slope never cuts it. The paint reads `discSpot`. */
export function createGroundDisc(paint: Material, reachMeters: number): GroundDisc {
  const cloth = createGroundCloth(CELLS, CELLS);
  const object = new Mesh(cloth.shape, paint);
  let [lastX, lastZ] = [Infinity, Infinity];

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // the cloth goes from place to place

  return {
    object,
    lay({ x, z }) {
      if (x === lastX && z === lastZ) {
        return;
      }

      [lastX, lastZ] = [x, z];
      cloth.lay((point, along, across) => {
        point.first = along * 2 - 1;
        point.second = 1 - across * 2;
        point.x = x + point.first * reachMeters;
        point.z = z - point.second * reachMeters;
      });
    },
  };
}
