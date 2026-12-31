import { floorHeightAt, type GroundPoint, NIGHTFALL } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import { atan, mix, positionGeometry, smoothstep, uniform, vec3 } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { BLOOD } from "./blood-paint";

const LASTS = 0.75;
const HEIGHT = 0.12;

/** The points of the wave, as the border of the wings of a bat. */
const SCALLOPS = 13;

export interface NightBurst {
  object: Mesh;
  burst: (place: GroundPoint) => void;
  show: (seconds: number) => void;
}

/** A wave of night that opens on the ground, as far as the blow goes. */
export function createNightBurst(): NightBurst {
  const age = uniform(1);
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const scallop = angle
    .mul(SCALLOPS / 2)
    .sin()
    .abs()
    .mul(0.1);
  const front = age.oneMinus().pow(3).oneMinus().mul(0.94);
  const torn = brushNoise(onCircle(angle).mul(3).add(far.mul(2)))
    .sub(0.5)
    .mul(0.24);
  const outside = front.sub(scallop.mul(front)).sub(far);
  const hole = far.sub(smoothstep(0.12, 1, age).mul(front)).add(torn);
  const edge = outside.min(hole);
  const dark = mix(paint(BLOOD.ink), paint(BLOOD.dark), past(outside.negate().add(0.2), 0));
  const color = mix(dark, paint(BLOOD.bright), past(outside.negate().add(0.075), 0));
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(color, vec3(1), past(outside.negate().add(0.022), 0)),
      opacityNode: past(edge, 0)
        .mul(smoothstep(0.7, 1, age).oneMinus())
        .mul(0.9),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.scale.setScalar(NIGHTFALL.reach);
  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    burst({ x, z }) {
      age.value = 0;
      object.position.set(x, floorHeightAt({ x, z }) + HEIGHT, z);
    },
    show(seconds) {
      object.visible = age.value < 1;
      age.value += seconds / LASTS;
    },
  };
}
