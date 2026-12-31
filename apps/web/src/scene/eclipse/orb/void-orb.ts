import { Mesh, type Object3D, PlaneGeometry } from "three";
import { atan, float, mix, positionGeometry, smoothstep, uniform } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { FACING_CAMERA } from "../../view/camera";
import {
  aroundMiddle,
  drawArms,
  drawPulledSpecks,
  ECLIPSE,
  paintOver,
  pastArm,
} from "../eclipse-paint";
import { orbMomentAt } from "./orb-moments";

/** From the middle to the end of the drawing, in meters. */
const REACH_METERS = 0.95;

/** The black core, in shares of the drawing. */
const CORE = 0.125;

const PULSES_PER_SECOND = 0.45;

interface OrbLook {
  age: UniformNode<"float", number>;
  /** Grows faster while she gathers energy, so what is pulled runs and never jumps. */
  pulled: UniformNode<"float", number>;
  charge: UniformNode<"float", number>;
  burst: UniformNode<"float", number>;
  strength: UniformNode<"float", number>;
  beat: UniformNode<"float", number>;
}

function paintOrb({ age, pulled, charge, burst, strength, beat }: OrbLook): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const kick = burst.oneMinus().pow(2).mul(strength);
  const rays = brushNoise(aroundMiddle(spot, 2.8).add(age.mul(0.6))).max(0); // or the light would turn inside out
  // Eight points, four of them longer, only while the light leaves.
  const points = angle.mul(4).cos().abs().pow(10).mul(0.35).add(angle.mul(2).cos().abs().pow(24));
  const corona = rays
    .mul(charge.mul(0.16).add(0.075).add(beat.mul(0.02)))
    .add(kick.mul(points.mul(0.5).add(0.14)))
    .add(CORE);
  const glow = smoothstep(CORE - 0.02, corona, far).oneMinus();
  const core = past(float(CORE).sub(far), 0);
  const rim = ring(far, float(CORE + 0.008), charge.mul(0.012).add(kick.mul(0.02)).add(0.016));
  const arms = pastArm(drawArms(spot, { arms: 3, twist: 1.1, turned: pulled }), 0.72)
    .mul(smoothstep(0.62, 0.2, far))
    .mul(smoothstep(CORE, CORE + 0.05, far))
    .mul(charge.mul(0.85).add(0.16));
  const specks = drawPulledSpecks(spot, { ways: 11, size: 0.017, moved: pulled.mul(0.5) })
    .mul(smoothstep(0.75, 0.5, far))
    .mul(charge.mul(0.4).add(0.6));
  const wave = ring(far, burst.sqrt().mul(0.85), float(0.012)).mul(kick.sqrt()).mul(0.9);
  // It takes the light from around it, or it would be lost over the grass.
  const shade = {
    color: paint(ECLIPSE.black),
    opacity: smoothstep(0.4, CORE, far).mul(charge.mul(0.25).add(0.42)),
  };
  const pulledIn = paintOver(shade, paint(ECLIPSE.pale), arms.max(specks).max(wave));
  const lit = paintOver(pulledIn, mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), glow), glow);
  const white = paintOver(lit, paint(ECLIPSE.light), past(glow, 0.6).max(rim));
  const { color, opacity } = paintOver(white, paint(ECLIPSE.black), core.mul(rim.oneMinus()));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({ colorNode: color, opacityNode: opacity }),
  );

  object.quaternion.copy(FACING_CAMERA);
  object.scale.setScalar(REACH_METERS);
  object.renderOrder = DRAW_ORDER.effect;
  object.frustumCulled = false;

  return object;
}

/** The sphere of the void on the scepter: a small eclipse that drinks the light around it. */
export function createVoidOrb(orb: Object3D): StrikeEffect {
  const look: OrbLook = {
    age: uniform(0),
    pulled: uniform(0),
    charge: uniform(0),
    burst: uniform(1),
    strength: uniform(0),
    beat: uniform(0),
  };
  const object = paintOrb(look);

  return {
    object,
    show(pose, seconds) {
      const { charge, burst, strength } = orbMomentAt(pose);

      look.age.value += seconds;
      look.pulled.value += seconds * (0.35 + charge * 3);
      look.charge.value = charge;
      look.burst.value = burst;
      look.strength.value = strength;
      look.beat.value = Math.sin(look.age.value * PULSES_PER_SECOND * Math.PI * 2);
      orb.getWorldPosition(object.position);
      object.visible = pose.action.kind !== "fallen";
    },
  };
}
