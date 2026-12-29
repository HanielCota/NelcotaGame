import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Mesh, type Object3D, PlaneGeometry } from "three";
import { atan, fract, mix, positionGeometry, uniform } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";

const MARK_HEIGHT = 0.2;
const CORNERS = 4;

/** Four corners around the feet of who the skill would hit. */
export interface CaughtMark {
  object: Object3D;
  show: (feet: GroundPoint, radius: number, open: number) => void;
}

export function createCaughtMark(): CaughtMark {
  const open = uniform(0);
  const spot = positionGeometry.xy;
  const reach = spot.length();
  const slice = fract(
    atan(spot.y, spot.x)
      .div(Math.PI * 2)
      .mul(CORNERS),
  );
  const corners = past(slice.sub(0.5).abs().negate(), -0.3);
  const line = ring(reach, uniform(0.84), uniform(0.08));
  const ink = ring(reach, uniform(0.84), uniform(0.14));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint("#3a0f0a"), paint("#ff5a3c"), line),
      opacityNode: ink.mul(corners).mul(open),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.renderOrder = DRAW_ORDER.effect; // over the area of the skill

  return {
    object,
    show({ x, z }, radius, share) {
      object.position.set(x, floorHeightAt({ x, z }) + MARK_HEIGHT, z);
      object.scale.setScalar(radius * (1.35 - 0.35 * share));
      open.value = share;
    },
  };
}
