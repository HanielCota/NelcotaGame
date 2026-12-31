import { Mesh, type Object3D, PlaneGeometry } from "three";
import {
  atan,
  cos,
  float,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  step,
  uniform,
  vec2,
} from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import type { StrikeEffect } from "../../strikes/strike-effect";
import { FACING_CAMERA } from "../../view/camera";
import {
  aroundMiddle,
  type Coat,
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

const PULSES_PER_SECOND = 0.8;

/** How much bigger it gets with each pulse, and with all the energy in it. */
const PULSE_SIZE = 0.05;
const CHARGE_SIZE = 0.3;

/** The energy arrives at once, and goes away little by little, also between two darts. */
const COOLS_PER_SECOND = 2.6;

/** The two moons that turn around it, each one on its own leaning way. */
const ORBITS = [
  { lean: 0.5, reach: 0.31, turns: 1, size: 0.034 },
  { lean: -0.75, reach: 0.4, turns: -0.7, size: 0.026 },
] as const;

/** How flat an orbit looks from the camera. */
const FLATNESS = 0.36;

/** The light that a moon leaves on its way, in shares of a turn. */
const ORBIT_TAIL = 0.42;

interface OrbLook {
  age: UniformNode<"float", number>;
  /** Grows faster while she gathers energy, so what is pulled runs and never jumps. */
  pulled: UniformNode<"float", number>;
  charge: UniformNode<"float", number>;
  burst: UniformNode<"float", number>;
  strength: UniformNode<"float", number>;
  beat: UniformNode<"float", number>;
}

/** A moon and the light behind it. From behind the sphere to before it, and back. */
function drawOrbit(
  spot: Node<"vec2">,
  turned: Node<"float">,
  { lean, reach, turns, size }: (typeof ORBITS)[number],
): { behind: Node<"float">; before: Node<"float"> } {
  const across = spot.x.mul(Math.cos(lean)).add(spot.y.mul(Math.sin(lean)));
  const along = spot.y.mul(Math.cos(lean)).sub(spot.x.mul(Math.sin(lean)));
  const flat = vec2(across, along.div(FLATNESS));
  const now = turned.mul(turns);
  const moon = vec2(sin(now), cos(now).mul(FLATNESS)).mul(reach);
  const passed = now
    .sub(atan(flat.x, flat.y))
    .mul(Math.sign(turns))
    .div(Math.PI * 2)
    .fract();
  const tail = smoothstep(ORBIT_TAIL, 0, passed);
  const line = smoothstep(0.02, 0.008, flat.length().sub(reach).abs()).mul(tail);
  const dot = past(float(size).sub(vec2(across, along).sub(moon).length()), 0);
  const all = line.max(dot);
  const isBefore = step(along, 0);

  return { behind: all.mul(isBefore.oneMinus()), before: all.mul(isBefore) };
}

/** What turns around the sphere goes under it, and then over it. */
function paintOrbits(
  spot: Node<"vec2">,
  turned: Node<"float">,
): { under: (coat: Coat) => Coat; over: (coat: Coat) => Coat } {
  const [wide, small] = ORBITS.map((orbit) => drawOrbit(spot, turned, orbit));
  const behind = (wide?.behind ?? float(0)).max(small?.behind ?? 0);
  const before = (wide?.before ?? float(0)).max(small?.before ?? 0);

  return {
    under: (coat) => paintOver(coat, paint(ECLIPSE.pale), behind),
    over: (coat) => paintOver(coat, paint(ECLIPSE.light), before),
  };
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
    .mul(charge.mul(0.16).add(0.075).add(beat.mul(0.035)))
    .add(kick.mul(points.mul(0.5).add(0.14)))
    .add(CORE);
  const glow = smoothstep(CORE - 0.02, corona, far).oneMinus();
  const core = past(float(CORE).sub(far), 0);
  const rim = ring(far, float(CORE + 0.008), charge.mul(0.012).add(kick.mul(0.02)).add(0.016));
  const arms = pastArm(drawArms(spot, { arms: 3, twist: 1.1, turned: pulled }), 0.72)
    .mul(smoothstep(0.62, 0.2, far))
    .mul(smoothstep(CORE, CORE + 0.05, far))
    .mul(charge.mul(0.85).add(0.16));
  const specks = drawPulledSpecks(spot, { ways: 15, size: 0.02, moved: pulled.mul(0.5) })
    .mul(smoothstep(0.75, 0.5, far))
    .mul(charge.mul(0.4).add(0.6));
  const wave = ring(far, burst.sqrt().mul(0.85), float(0.012)).mul(kick.sqrt()).mul(0.9);
  // It takes the light from around it, or it would be lost over the grass.
  const shade = {
    color: paint(ECLIPSE.black),
    opacity: smoothstep(0.4, CORE, far).mul(charge.mul(0.25).add(0.42)),
  };
  const pulledIn = paintOver(shade, paint(ECLIPSE.pale), arms.max(specks).max(wave));
  const orbits = paintOrbits(spot, pulled.mul(4.5));
  const lit = paintOver(
    orbits.under(pulledIn),
    mix(paint(ECLIPSE.violet), paint(ECLIPSE.pale), glow),
    glow,
  );
  const white = paintOver(lit, paint(ECLIPSE.light), past(glow, 0.6).max(rim));
  const { color, opacity } = orbits.over(
    paintOver(white, paint(ECLIPSE.black), core.mul(rim.oneMinus())),
  );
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
      const { charge: gathered, burst, strength } = orbMomentAt(pose);
      const cooled = look.charge.value - seconds * COOLS_PER_SECOND;
      const charge = Math.max(gathered, cooled, 0);

      look.age.value += seconds;
      look.pulled.value += seconds * (0.35 + charge * 3);
      look.charge.value = charge;
      look.burst.value = burst;
      look.strength.value = strength;
      look.beat.value = Math.sin(look.age.value * PULSES_PER_SECOND * Math.PI * 2);
      object.scale.setScalar(
        REACH_METERS * (1 + look.beat.value * PULSE_SIZE + charge * CHARGE_SIZE),
      );
      orb.getWorldPosition(object.position);
      object.visible = pose.action.kind !== "fallen";
    },
  };
}
