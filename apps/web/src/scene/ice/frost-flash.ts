import { float, mix, smoothstep, vec3 } from "three/tsl";

import { past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createFlash, type Flash, type PaintFlash } from "../effects/flash";
import { ICE } from "./ice-paint";
import { drawSnowflake } from "./snowflake";

const FLASH_SECONDS = 0.36;

const paintSnowflake: PaintFlash = (spot, age) => {
  const reach = spot.length();
  const opened = age.mul(2.6).min(1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.35, 1, age).oneMinus();
  const flake = drawSnowflake(spot.div(opened.mul(0.86).add(0.1)), left.mul(0.038), age.mul(0.5));
  const body = past(flake, 0);
  const halo = past(flake, -0.045).mul(left);
  const heart = past(smoothstep(0, 0.6, age).oneMinus().mul(0.24).sub(reach), 0);
  const wave = ring(reach, opened.mul(0.9), left.mul(0.035));
  const white = body.max(heart);

  return {
    colorNode: mix(mix(paint(ICE.deep), paint(ICE.pale), wave), vec3(1), white),
    opacityNode: white.max(wave.mul(0.9)).max(halo.mul(float(0.85))),
  };
};

/** A snowflake that opens where the ice hits, and looks at the camera. */
export function createFrostFlash(): Flash {
  return createFlash(paintSnowflake, FLASH_SECONDS);
}
