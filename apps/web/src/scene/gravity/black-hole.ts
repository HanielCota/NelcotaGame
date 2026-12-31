import { Mesh, PlaneGeometry } from "three";
import { atan, float, mix, positionGeometry, smoothstep, step, uniform, vec2 } from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import {
  aroundMiddle,
  type Coat,
  drawArms,
  ECLIPSE,
  paintOver,
  pastArm,
} from "../eclipse/eclipse-paint";
import { FACING_CAMERA } from "../view/camera";

/** Everything here is in shares of the drawing, from its middle to its end. */
const CORE = 0.29;
const DISC = { from: 0.4, to: 0.94, flatness: 0.2, lean: -0.24 } as const;

export interface BlackHole {
  object: Mesh;
  age: UniformNode<"float", number>;
  /** How far the drawing goes, in meters. It is gone at 0. */
  resize: (meters: number) => void;
}

/** The light that falls around it, seen almost from the side. */
function drawDisc(
  spot: Node<"vec2">,
  age: Node<"float">,
): { light: Node<"float">; isBefore: Node<"float"> } {
  const across = spot.x.mul(Math.cos(DISC.lean)).add(spot.y.mul(Math.sin(DISC.lean)));
  const along = spot.y.mul(Math.cos(DISC.lean)).sub(spot.x.mul(Math.sin(DISC.lean)));
  const flat = vec2(across, along.div(DISC.flatness));
  const far = flat.length();
  const streaks = brushNoise(
    vec2(far.mul(9), atan(flat.x, flat.y).cos().mul(1.6).add(age.mul(1.1))),
  );
  const light = smoothstep(DISC.to, DISC.from, far)
    .mul(smoothstep(DISC.from - 0.06, DISC.from, far))
    .mul(streaks.mul(0.7).add(0.55))
    .clamp(0, 1);

  return { light, isBefore: step(along, 0) };
}

/** A small star that died: a black ball with light that turns around it and never gets out. */
export function createBlackHole(): BlackHole {
  const age = uniform(0);
  const spot = positionGeometry.xy;
  const far = spot.length();
  const { light, isBefore } = drawDisc(spot, age);
  const flames = brushNoise(aroundMiddle(spot, 2.4).add(age.mul(0.5)));
  const halo = smoothstep(CORE, flames.mul(0.24).add(CORE + 0.1), far).oneMinus();
  const arms = pastArm(drawArms(spot, { arms: 2, twist: 1.3, turned: age.mul(0.5) }), 0.8)
    .mul(smoothstep(0.98, 0.5, far))
    .mul(smoothstep(CORE, CORE + 0.12, far))
    .mul(0.75);
  // It takes the light from around it, or it would be lost over the grass.
  const shade: Coat = {
    color: paint(ECLIPSE.black),
    opacity: smoothstep(0.8, CORE, far).mul(0.6),
  };
  const glowing = mix(paint(ECLIPSE.violet), paint(ECLIPSE.light), past(light, 0.62));
  const pulled = paintOver(shade, paint(ECLIPSE.pale), arms);
  const lit = paintOver(pulled, mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), halo), halo);
  const behind = paintOver(lit, glowing, light.mul(isBefore.oneMinus()));
  const core = paintOver(behind, paint(ECLIPSE.black), past(float(CORE).sub(far), 0));
  const rim = paintOver(core, paint(ECLIPSE.light), ring(far, float(CORE + 0.012), float(0.02)));
  const { color, opacity } = paintOver(rim, glowing, light.mul(isBefore));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
  );

  object.quaternion.copy(FACING_CAMERA);
  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return {
    object,
    age,
    resize(meters) {
      object.visible = meters > 0.01;
      object.scale.setScalar(Math.max(meters, 0.001));
    },
  };
}
