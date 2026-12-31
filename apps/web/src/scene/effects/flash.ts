import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Mesh, PlaneGeometry, Quaternion, Vector3 } from "three";
import { positionGeometry, uniform } from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { FACING_CAMERA } from "../view/camera";

export interface Flash {
  object: Mesh;
  flash: (place: GroundPoint, look: { height: number; size: number; turn: number }) => void;
  show: (seconds: number) => void;
}

/** Paints one flash. The spot goes from -1 to 1, and the age from 0 to 1. */
export type PaintFlash = (
  spot: Node<"vec2">,
  age: Node<"float">,
) => { colorNode: Node<"vec3">; opacityNode: Node<"float"> };

const LYING = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

/** A drawing that opens where a blow hits, looks at the camera or lies down, and is gone in an instant. */
export function createFlash(
  paintFlash: PaintFlash,
  lastsSeconds: number,
  { isLying = false } = {},
): Flash {
  const age = uniform(1);
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    // What lies on the ground stays under the bodies.
    createGlowPaint({ depthTest: isLying, ...paintFlash(positionGeometry.xy, age) }),
  );

  object.renderOrder = isLying ? DRAW_ORDER.mark : DRAW_ORDER.front;
  object.frustumCulled = false;

  return {
    object,
    flash({ x, z }, { height, size, turn }) {
      age.value = 0;
      object.position.set(x, floorHeightAt({ x, z }) + height, z);
      object.quaternion.copy(isLying ? LYING : FACING_CAMERA);
      object.rotateZ(turn);
      object.scale.setScalar(size);
    },
    show(seconds) {
      object.visible = age.value < 1;
      age.value += seconds / lastsSeconds;
    },
  };
}
