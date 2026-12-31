import type { GroundPoint } from "@nelcota/game";
import { MathUtils, Mesh, PlaneGeometry } from "three";
import { atan, positionGeometry, smoothstep, uniform } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { FACING_CAMERA } from "../view/camera";

const METERS = 7;
const RAYS = 9;
const LIGHT_PER_SECOND = 2.5;
const IN_FRONT = 2.5; // or the leaves would hide it

/** Where the last boss of the phase hangs. */
export type Perch = GroundPoint & { readonly height: number };

export interface TreeLight {
  readonly object: Mesh;
  /** Null when nobody hangs from the tree. */
  show: (perch: Perch | null, seconds: number) => void;
}

/** The old tree of each map shines when it calls the last boss of the phase, and goes out when he falls. */
export function createTreeLight(): TreeLight {
  const light = uniform(0);
  const age = uniform(0);
  const spot = positionGeometry.xy;
  const reach = spot.length();
  const rays = atan(spot.y, spot.x).mul(RAYS).add(age.mul(0.6)).sin().mul(0.3).add(0.7);
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      color: "#ffd77a",
      opacityNode: smoothstep(1, 0, reach).pow(1.6).mul(rays).mul(0.8).mul(light),
    }),
  );

  object.quaternion.copy(FACING_CAMERA);
  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show(perch, seconds) {
      light.value = MathUtils.damp(light.value, Number(perch !== null), LIGHT_PER_SECOND, seconds);
      age.value += seconds;
      object.visible = light.value > 0.01;

      if (perch !== null) {
        object.position.set(perch.x, perch.height, perch.z + IN_FRONT);
        object.scale.setScalar(METERS + Math.sin(age.value * 2.2) * 0.5);
      }
    },
  };
}
