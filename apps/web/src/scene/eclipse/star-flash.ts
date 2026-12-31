import { mix, smoothstep, vec2, vec3 } from "three/tsl";

import { past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createFlash, type Flash, type PaintFlash } from "../effects/flash";
import { drawFourStar, ECLIPSE } from "./eclipse-paint";

const FLASH_SECONDS = 0.34;

/** A star that breaks into its four points, and each one flies to its own side. */
const paintStar: PaintFlash = (spot, age) => {
  const opened = age.mul(2.2).min(1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.3, 1, age).oneMinus();
  const sides = spot.abs();
  // The four points are the same one, folded over both axes.
  const point = vec2(sides.x.min(sides.y), sides.x.max(sides.y).sub(opened.mul(0.62)));
  const body = left.sub(point.x.div(0.15)).sub(point.y.abs().div(0.4));
  const heart = drawFourStar(spot, 0.55).sub(smoothstep(0, 0.5, age));
  const white = past(body, 0.45).max(past(heart, 0));
  const wave = ring(spot.length(), opened.mul(0.66), left.mul(0.022));

  return {
    colorNode: mix(mix(paint(ECLIPSE.deep), paint(ECLIPSE.pale), wave), vec3(1), white),
    opacityNode: past(body, 0).max(white).max(wave.mul(0.8)),
  };
};

export function createStarFlash(): Flash {
  return createFlash(paintStar, FLASH_SECONDS);
}
