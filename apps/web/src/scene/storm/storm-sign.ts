import { Mesh, PlaneGeometry } from "three";
import {
  atan,
  float,
  max,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  vec2,
} from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { FACING_CAMERA } from "../view/camera";
import { STORM } from "./storm-paint";

const RAYS = 5;
const SIZE_METERS = 0.31;

export interface StormSign {
  readonly object: Mesh;
  /** From 0 to 1, how much it is the one that he points at. */
  readonly chosen: UniformNode<"float", number>;
  readonly resize: (size: number) => void;
}

/** The sign of his marks: half of a sun with five rays over a line. It looks at the camera. */
export function createStormSign(): StormSign {
  const chosen = uniform(0);
  const spot = positionGeometry.xy;
  const place = spot.add(vec2(0, 0.3));
  const far = place.length();
  const angle = atan(place.y, place.x).div(Math.PI);
  const isOver = step(0, place.y);
  const sun = past(float(0.34).sub(far), 0);
  const beam = angle.mul(RAYS).sub(0.5).fract().sub(0.5).abs().mul(2);
  const ray = past(float(0.42).sub(beam), 0).mul(step(0.46, far)).mul(step(far, 0.86));
  const line = past(float(0.055).sub(place.y.add(0.1).abs()), 0).mul(step(place.x.abs(), 0.86));
  const drawn = max(sun.max(ray).mul(isOver), line);
  // The one that he points at is inside a circle.
  const circle = ring(spot.length(), float(0.93), float(0.055)).mul(chosen);
  const halo = smoothstep(1, 0.1, spot.length()).mul(mix(0.25, 0.4, chosen));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      depthTest: false,
      colorNode: mix(
        paint(STORM.amber),
        mix(paint(STORM.gold), paint(STORM.cream), chosen.mul(0.4)),
        drawn.max(circle),
      ),
      opacityNode: drawn.max(circle).max(halo),
    }),
  );

  object.quaternion.copy(FACING_CAMERA);
  object.renderOrder = DRAW_ORDER.front;
  object.frustumCulled = false;

  return {
    object,
    chosen,
    resize(size) {
      object.scale.setScalar(Math.max(size, 0.001) * SIZE_METERS * (1 + chosen.value * 0.2));
    },
  };
}
