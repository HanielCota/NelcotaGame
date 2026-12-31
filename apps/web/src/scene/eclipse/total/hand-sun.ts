import { Mesh, PlaneGeometry, type Vector3 } from "three";
import { atan, mix, positionGeometry, smoothstep, uniform, vec3 } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { FACING_CAMERA } from "../../view/camera";
import { ECLIPSE } from "../eclipse-paint";
import type { EclipseMoment } from "./moments";

/** From the middle to the end of the corona, in meters. */
const CORONA_METERS = 1;

/** The black disc, in shares of the corona. */
const DISC = 0.42;

export interface HandSun {
  object: Mesh;
  show: (moment: EclipseMoment, place: Vector3) => void;
}

/** A second black sun, with no ring of its own, in front of the open hand. */
export function createHandSun(): HandSun {
  const age = uniform(0);
  const light = uniform(0);
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const rays = brushNoise(onCircle(angle).mul(2.6).add(age.mul(0.7)));
  const flame = mix(DISC + 0.1, 0.98, rays.mul(light.mul(0.3).add(0.7)));
  const corona = smoothstep(DISC - 0.02, flame, far).oneMinus();
  const disc = past(far.negate(), -DISC);
  const rim = ring(far, vec3(DISC + 0.02).x, light.mul(0.025).add(0.028));
  const white = rim.max(past(corona, 0.62).mul(disc.oneMinus()));
  const glow = mix(paint(ECLIPSE.deep), paint(ECLIPSE.pale), corona);
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(mix(glow, vec3(1), white), paint(ECLIPSE.black), disc.mul(rim.oneMinus())),
      opacityNode: corona.mul(0.9).max(disc).max(rim),
    }),
  );

  object.quaternion.copy(FACING_CAMERA);
  object.renderOrder = DRAW_ORDER.front + 0.2;
  object.frustumCulled = false;

  return {
    object,
    show({ seconds, grown, pulse, closed }, place) {
      const size = grown * (1 - 0.55 * closed) * (1 + pulse * 0.08);

      object.visible = size > 0.01;
      object.position.copy(place);
      object.scale.setScalar(Math.max(size, 0.001) * CORONA_METERS);
      age.value = seconds;
      light.value = 0.3 + pulse * 0.7;
    },
  };
}
