import { float, mix, smoothstep, step, vec2 } from "three/tsl";
import type { Node } from "three/webgpu";

import { past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createFlash, type Flash, type PaintFlash } from "../effects/flash";
import { drawArms, drawDiamond, drawFourStar, ECLIPSE, paintOver } from "./eclipse-paint";

const FLASH_SECONDS = 0.42;
const WAVE_SECONDS = 0.5;
const CROWN_SECONDS = 0.55;

/** Everything goes to the middle first, for this share of the time. */
const PULLS = 0.32;

/** What is pulled: curved arms that close over the middle. */
function drawPull(spot: Node<"vec2">, age: Node<"float">): Node<"float"> {
  const pulled = age.div(PULLS).min(1);
  const far = spot.length();
  const reach = mix(0.82, 0.06, pulled.mul(pulled));
  const arms = drawArms(spot, { arms: 5, twist: 1.5, turned: age.mul(2.5) });
  // Thin at the end of each arm.
  const thick = smoothstep(reach, reach.mul(0.3), far).mul(0.55);

  return smoothstep(0.94, 1.06, arms.add(thick)).mul(step(far, reach)).mul(step(age, PULLS));
}

/** A star that breaks into its four points, and each one flies to its own side. */
const paintStar: PaintFlash = (spot, age) => {
  const since = age
    .sub(PULLS)
    .div(1 - PULLS)
    .clamp(0, 1);
  const opened = since.mul(2.4).min(1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.35, 1, since).oneMinus().mul(step(PULLS, age));
  const sides = spot.abs();
  // The four points are the same one, folded over both axes.
  const point = vec2(sides.x.min(sides.y), sides.x.max(sides.y).sub(opened.mul(0.6)));
  const body = left.sub(point.x.div(0.13)).sub(point.y.abs().div(0.4));
  const heart = drawFourStar(spot, 0.62)
    .sub(smoothstep(0, 0.6, since))
    .sub(step(age, PULLS));
  const pull = drawPull(spot, age);
  const white = past(body, 0.4).max(past(heart, 0)).max(pull.mul(0.35));
  const wave = ring(spot.length(), opened.mul(0.52), left.mul(0.018));

  return {
    colorNode: mix(
      mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), wave),
      paint(ECLIPSE.light),
      white,
    ),
    opacityNode: past(body, 0).max(white).max(wave.mul(0.85)).max(pull.mul(0.95)),
  };
};

/** A circle that runs over the ground, with a point on each side. */
const paintWave: PaintFlash = (spot, age) => {
  const opened = age.mul(1.9).min(1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.35, 1, age).oneMinus();
  const far = spot.length();
  const reach = opened.mul(0.86);
  const line = ring(far, reach, left.mul(0.022).add(0.004));
  const inner = ring(far, reach.mul(0.7), left.mul(0.01));
  const sides = spot.abs();
  const point = vec2(sides.x.min(sides.y), sides.x.max(sides.y).sub(reach));
  const gems = past(drawDiamond(point, 0.045, 0.12), 0);
  const inside = smoothstep(reach.mul(0.35), reach, far).mul(step(far, reach));
  const white = line.max(gems);

  return {
    colorNode: mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), white),
    opacityNode: white.max(inner.mul(0.8)).max(inside.mul(0.5)).mul(left),
  };
};

/** A small eclipse whose crown jumps out, and which then closes over itself. */
const paintCrown: PaintFlash = (spot, age) => {
  const far = spot.length();
  const jumped = age.mul(4).min(1);
  const left = smoothstep(0.3, 0.9, age).oneMinus();
  const core = left.mul(0.2);
  const rays = drawArms(spot, { arms: 14, twist: 0, turned: float(0) });
  const longRays = drawArms(spot, { arms: 4, twist: 0, turned: float(0.5) }).pow(6);
  const crown = rays.mul(0.16).add(longRays.mul(0.4)).add(0.12).mul(jumped).mul(left).add(core);
  const wave = ring(far, smoothstep(0.15, 0.9, age).mul(0.9), left.mul(0.03));
  const lit = {
    color: mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), smoothstep(crown, core, far)),
    opacity: past(crown.sub(far), 0),
  };
  const waved = paintOver(lit, paint(ECLIPSE.pale), wave.mul(0.9));
  const { color, opacity } = paintOver(
    waved,
    paint(ECLIPSE.black),
    past(core.mul(0.85).sub(far), 0),
  );

  return { colorNode: color, opacityNode: opacity };
};

export function createStarFlash(): Flash {
  return createFlash(paintStar, FLASH_SECONDS);
}

export function createGroundWave(): Flash {
  return createFlash(paintWave, WAVE_SECONDS, { isLying: true });
}

export function createCrownFlash(): Flash {
  return createFlash(paintCrown, CROWN_SECONDS);
}
