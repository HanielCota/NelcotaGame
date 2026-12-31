import { floorHeightAt, STEP_SECONDS } from "@nelcota/game";
import { CylinderGeometry, Mesh } from "three";
import { mix, positionLocal, smoothstep, uniform, uv, vec2 } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { BLOOD } from "./blood-paint";

const TALL = 1.7;
const FADE_PER_SECOND = 5;

/** It blinks for this long before it ends. */
const WARNS_SECONDS = 1.2;

/** Dark flames around the feet while the night gives health back for each blow. */
export function createNightAura(): StrikeEffect {
  const age = uniform(0);
  const shown = uniform(0);
  const place = uv(); // y goes from 0, on the ground, to 1
  const around = onCircle(place.x.mul(Math.PI * 2)).mul(2.6);
  const flame = brushNoise(
    vec2(around.x.add(around.y.mul(0.6)), around.y.sub(age.mul(2.4)).add(place.y.mul(2.2))),
  );
  const edge = flame.sub(mix(0.36, 0.86, place.y));
  const color = mix(paint(BLOOD.ink), paint(BLOOD.dark), past(edge, 0.05));
  const object = new Mesh(
    new CylinderGeometry(0.98, 0.72, TALL, 40, 1, true).translate(0, TALL / 2, 0),
    createGlowPaint({
      colorNode: mix(color, paint(BLOOD.bright), past(edge, 0.17)),
      opacityNode: past(edge, 0)
        .mul(smoothstep(0, 0.12, positionLocal.y))
        .mul(shown)
        .mul(0.78),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;

  return {
    object,
    show({ x, z, night }, seconds) {
      const left = (night?.steps ?? 0) * STEP_SECONDS;
      const blink = left < WARNS_SECONDS ? 0.6 + 0.4 * Math.sin(left * 22) : 1;
      const goal = left > 0 ? blink : 0;

      age.value += seconds;
      shown.value += (goal - shown.value) * (1 - Math.exp(-FADE_PER_SECOND * seconds));
      object.visible = shown.value > 0.02;
      object.position.set(x, floorHeightAt({ x, z }), z);
    },
  };
}
