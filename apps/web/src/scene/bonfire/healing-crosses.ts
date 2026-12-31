import { PlaneGeometry } from "three";
import { float, min, mix, positionGeometry, smoothstep } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { Marks } from "../enemies/marks";
import { BONFIRE } from "./bonfire-paint";

/** Of the arms of a cross, in shares of half of its drawing. */
const LONG = 0.74;
const THICK = 0.26;
const BORDER = 0.1;
const HALO = 0.26;

/** The green crosses that tell that something heals. Who creates them puts each one in its place. */
export function createHealingCrosses(count: number): Marks {
  const { x, y } = positionGeometry.xy.abs();
  const standing = x.sub(THICK).max(y.sub(LONG));
  const lying = x.sub(LONG).max(y.sub(THICK));
  const outside = min(standing, lying);
  const crosses = new Marks(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(
        paint(BONFIRE.leaf),
        paint(BONFIRE.white),
        past(float(-BORDER).sub(outside), 0),
      ),
      opacityNode: past(outside.negate(), 0).max(smoothstep(HALO, 0, outside).mul(0.4)),
    }),
    count,
  );

  crosses.object.renderOrder = DRAW_ORDER.front;

  return crosses;
}
