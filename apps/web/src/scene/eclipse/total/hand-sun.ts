import { Mesh, PlaneGeometry, type Vector3 } from "three";
import { atan, float, mix, positionGeometry, smoothstep, uniform } from "three/tsl";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { FACING_CAMERA } from "../../view/camera";
import { drawArms, drawPulledSpecks, ECLIPSE, paintOver, pastArm } from "../eclipse-paint";
import type { EclipseMoment } from "./moments";

/** From the middle to the end of the drawing, in meters. The corona ends at 1. */
const REACH_METERS = 1.8;

/** The black disc. */
const DISC = 0.42;

export interface HandSun {
  object: Mesh;
  show: (moment: EclipseMoment, place: Vector3) => void;
}

/** A second black sun, with no ring of its own, in front of the open hand. */
export function createHandSun(): HandSun {
  const age = uniform(0);
  const light = uniform(0);
  /** From 0 to 1, how strongly it pulls what is around it. */
  const gather = uniform(0);
  const spot = positionGeometry.xy.mul(REACH_METERS);
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const rays = brushNoise(onCircle(angle).mul(4.2).add(age.mul(0.7)))
    .clamp(0, 1)
    .pow(1.6);
  const flame = mix(DISC + 0.1, 1.15, rays.mul(light.mul(0.3).add(0.7)));
  const corona = smoothstep(DISC - 0.02, flame, far).oneMinus();
  const disc = past(far.negate(), -DISC);
  const rim = ring(far, float(DISC + 0.02), light.mul(0.03).add(0.035));
  // Long curved threads that come from the air to the hand.
  const threads = pastArm(drawArms(spot, { arms: 4, twist: 0.8, turned: age.mul(2.2) }), 0.88)
    .mul(smoothstep(REACH_METERS, 0.9, far))
    .mul(smoothstep(DISC, DISC + 0.2, far));
  const specks = drawPulledSpecks(spot.div(REACH_METERS), {
    ways: 13,
    size: 0.014,
    moved: age.mul(1.4),
  });
  const pulled = {
    color: mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), smoothstep(1.4, 0.6, far)),
    opacity: threads.max(specks).mul(gather),
  };
  const glow = mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), corona);
  const lit = paintOver(pulled, glow, corona.mul(0.95));
  const white = paintOver(lit, paint(ECLIPSE.light), rim.max(past(corona, 0.62)));
  const { color, opacity } = paintOver(white, paint(ECLIPSE.black), disc.mul(rim.oneMinus()));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
  );

  object.quaternion.copy(FACING_CAMERA);
  object.renderOrder = DRAW_ORDER.front + 0.2;
  object.frustumCulled = false;

  return {
    object,
    show({ seconds, grown, beam, pulse, closed }, place) {
      const size = grown * (1 - 0.55 * closed) * (1 + pulse * 0.08);

      object.visible = size > 0.01;
      object.position.copy(place);
      object.scale.setScalar(Math.max(size, 0.001) * REACH_METERS);
      age.value = seconds;
      light.value = 0.3 + pulse * 0.7;
      gather.value = (1 - beam) * (1 - closed);
    },
  };
}
