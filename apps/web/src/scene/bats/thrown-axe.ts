import {
  floorHeightAt,
  type GroundPoint,
  smoothstep as stepOf,
  STEP_SECONDS,
  THROWN_AXE,
} from "@nelcota/game";
import { Group, Mesh, type Object3D, PlaneGeometry } from "three";
import { atan, fract, mix, positionGeometry, smoothstep, uniform, vec2, vec3 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { BLOOD } from "./blood-paint";

const FLIGHT_HEIGHT = 1.35;

/** The people of the world are this many times bigger than their models. */
const SCALE = 1.4;

/** From the hand to the place that stays still while it turns, close to the blades. */
const BALANCE_METERS = 0.26;

const TURNS_PER_SECOND = 3.6;
const LEAN = 0.22; // so the camera sees more than its edge
const TRAIL_RADIUS = 1.35;

/** An axe in the air, at the moment of the picture. */
export interface ShownAxe extends GroundPoint {
  owner: string;
  seconds: number;
}

export interface FlyingAxe {
  object: Object3D;
  show: (axe: ShownAxe) => void;
}

/** Two crimson strokes that run after the blades, as wide as what the axe cuts. */
function createSwirl(
  turn: UniformNode<"float", number>,
  shown: UniformNode<"float", number>,
): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const behind = fract(
    atan(spot.y, spot.x)
      .div(Math.PI * 2)
      .add(turn),
  );
  const hair = brushNoise(vec2(far.mul(9), behind.mul(5)))
    .sub(0.5)
    .mul(0.5);
  const band = smoothstep(0.34, 0.62, far).mul(smoothstep(0.93, 1, far).oneMinus());
  const edge = band
    .mul(behind.oneMinus().mul(1.25))
    .sub(0.3)
    .add(hair.mul(behind.add(0.2)));
  const crimson = mix(paint(BLOOD.dark), paint(BLOOD.bright), past(edge, 0.16));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(mix(crimson, paint(BLOOD.pale), past(edge, 0.5)), vec3(1), past(edge, 0.72)),
      opacityNode: past(edge, 0).mul(0.85).mul(shown),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.scale.setScalar(TRAIL_RADIUS);
  object.renderOrder = DRAW_ORDER.effect;

  return object;
}

/** The axe that flies away and comes back, lying down and turning. */
export function createThrownAxeMaker(createAxe: () => Group): () => FlyingAxe {
  return () => {
    const turn = uniform(0);
    const shown = uniform(0);
    const axe = createAxe();
    const wheel = new Group().add(axe);
    const object = new Group().add(wheel, createSwirl(turn, shown));

    // The pole goes from up to the side, and the blades cut the air as a plate.
    axe.rotation.z = -Math.PI / 2;
    axe.position.x = -BALANCE_METERS * SCALE;
    axe.scale.setScalar(SCALE);

    return {
      object,
      show({ x, z, seconds }) {
        const age = seconds + STEP_SECONDS;
        const lasts = THROWN_AXE.outSeconds + THROWN_AXE.backSeconds;

        turn.value = age * TURNS_PER_SECOND;
        shown.value = stepOf(age, 0, 0.1) * (1 - stepOf(age, lasts - 0.1, lasts) * 0.7);
        wheel.rotation.y = -turn.value * Math.PI * 2;
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);
        object.rotation.x = LEAN;
      },
    };
  };
}
