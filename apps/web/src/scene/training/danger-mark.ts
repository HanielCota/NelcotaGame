import { Mesh, PlaneGeometry } from "three";
import { atan, fract, mix, positionGeometry, step, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";

/** Over the grass and the slabs, in meters. */
export const MARK_HEIGHT = 0.14;
const NOTCHES = 20;

export interface DangerMark {
  object: Mesh;
  /**
   * From 0, just announced, to 1, landing now. It calls while a guard raised now would meet the
   * blow, and its border gets thicker, so nobody has to tell it by the color.
   */
  show: (progress: number, isCalling: boolean) => void;
}

/** Fills up on the ground, and the blow lands when it is full. */
export function createDangerMark(radius: number): DangerMark {
  const progress = uniform(0);
  const calling = uniform(0);
  const spot = positionGeometry.xy;
  const reach = spot.length();
  const inside = past(reach.negate(), -1);
  const border = past(reach, 0.9);
  const filled = past(progress.sub(reach), 0);
  const notches = step(
    0.5,
    fract(
      atan(spot.y, spot.x)
        .div(Math.PI * 2)
        .mul(NOTCHES),
    ),
  );
  const thick = past(reach, 0.8).mul(calling);
  const red = mix(paint("#d9301f"), paint("#ff6a35"), filled);
  const gold = mix(red, paint("#ffe08a"), border.mul(notches));

  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(gold, paint("#fff0b0"), thick),
      opacityNode: mix(0.34, 0.62, filled).max(border.max(thick).mul(0.95)).mul(inside),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.position.y = MARK_HEIGHT;
  object.scale.setScalar(radius);
  object.renderOrder = DRAW_ORDER.mark;

  return {
    object,
    show(share, isCalling) {
      progress.value = share;
      calling.value = Number(isCalling);
    },
  };
}
