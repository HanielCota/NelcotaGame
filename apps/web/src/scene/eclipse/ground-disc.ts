import type { GroundPoint } from "@nelcota/game";
import { Mesh, Vector2 } from "three";
import { positionGeometry, uniform, varying, vec2 } from "three/tsl";
import type { MeshBasicNodeMaterial } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGroundCloth } from "../skills/reach/ground-cloth";
import { projectFloor } from "../skills/reach/project-floor";

const CELLS = 18;

/** Where each point of the drawing is, from -1 to 1 on both sides. The north is up. */
const local = vec2(positionGeometry.x.mul(2).sub(1), positionGeometry.y);
export const discSpot = varying(local);

export interface GroundDisc {
  /** It stays at the origin: its points already are where they should be in the world. */
  object: Mesh;
  /** Lies down over the hills of this place, following the current land. */
  lay: (middle: GroundPoint) => void;
}

/** A round drawing that follows the ground, so a slope never cuts it. The paint reads `discSpot`. */
export function createGroundDisc(paint: MeshBasicNodeMaterial, reachMeters: number): GroundDisc {
  const cloth = createGroundCloth(CELLS, CELLS);
  const center = uniform(new Vector2());
  const floor = projectFloor(center.add(local.mul(vec2(reachMeters, -reachMeters))));
  const object = new Mesh(cloth, paint);

  paint.positionNode = floor.positionNode;

  object.renderOrder = DRAW_ORDER.mark;
  object.frustumCulled = false; // the cloth goes from place to place

  return {
    object,
    lay(middle) {
      center.value.set(middle.x, middle.z);
      floor.follow(middle);
    },
  };
}
