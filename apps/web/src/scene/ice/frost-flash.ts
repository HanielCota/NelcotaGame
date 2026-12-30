import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import { float, mix, positionGeometry, smoothstep, uniform, vec3 } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { FACING_CAMERA } from "../view/camera";
import { ICE } from "./ice-paint";
import { drawSnowflake } from "./snowflake";

const FLASH_SECONDS = 0.36;

export interface FrostFlash {
  object: Mesh;
  flash: (place: GroundPoint, look: { height: number; size: number; turn: number }) => void;
  show: (seconds: number) => void;
}

/** A snowflake that opens where the ice hits, and looks at the camera. */
export function createFrostFlash(): FrostFlash {
  const age = uniform(1);
  const spot = positionGeometry.xy;
  const reach = spot.length();
  const opened = age.mul(2.6).min(1).oneMinus().pow(3).oneMinus();
  const left = smoothstep(0.35, 1, age).oneMinus();
  const flake = drawSnowflake(spot.div(opened.mul(0.86).add(0.1)), left.mul(0.038), age.mul(0.5));
  const body = past(flake, 0);
  const halo = past(flake, -0.045).mul(left);
  const heart = past(smoothstep(0, 0.6, age).oneMinus().mul(0.24).sub(reach), 0);
  const wave = ring(reach, opened.mul(0.9), left.mul(0.035));
  const white = body.max(heart);
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      depthTest: false,
      colorNode: mix(mix(paint(ICE.deep), paint(ICE.pale), wave), vec3(1), white),
      opacityNode: white.max(wave.mul(0.9)).max(halo.mul(float(0.85))),
    }),
  );

  object.renderOrder = DRAW_ORDER.front;
  object.frustumCulled = false;

  return {
    object,
    flash({ x, z }, { height, size, turn }) {
      age.value = 0;
      object.position.set(x, floorHeightAt({ x, z }) + height, z);
      object.quaternion.copy(FACING_CAMERA);
      object.rotateZ(turn);
      object.scale.setScalar(size);
    },
    show(seconds) {
      object.visible = age.value < 1;
      age.value += seconds / FLASH_SECONDS;
    },
  };
}
