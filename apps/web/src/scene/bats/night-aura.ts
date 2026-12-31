import { floorHeightAt, STEP_SECONDS } from "@nelcota/game";
import { CylinderGeometry, Group, MathUtils, Mesh, PlaneGeometry } from "three";
import {
  float,
  floor,
  fract,
  hash,
  mix,
  positionGeometry,
  smoothstep,
  uniform,
  uv,
  vec2,
} from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { BLOOD } from "./blood-paint";

const TALL = 2.5;
const FADE_PER_SECOND = 5;

/** It gets weaker for this long before it ends, so nobody is surprised. */
const WEAKENS_SECONDS = 1;

/** Over the grass and the floor, or they would cut the circle. */
const RING_HEIGHT = 0.08;
const RING_METERS = 1.75;

/** The sparks go up in columns, one in each. */
const SPARK_COLUMNS = 16;
const SPARK_SIZE = 0.042;

type Amount = UniformNode<"float", number>;

/** Flames that go up around the body. The enemies are still seen through them. */
function createFlames(age: Amount, shown: Amount): Mesh {
  const place = uv(); // y goes from 0, on the ground, to 1
  const around = onCircle(place.x.mul(Math.PI * 2)).mul(2.6);
  const flame = brushNoise(
    vec2(around.x.add(around.y.mul(0.6)), around.y.sub(age.mul(2.4)).add(place.y.mul(2.2))),
  );
  const edge = flame.sub(mix(0.36, 0.86, place.y));
  const color = mix(paint(BLOOD.ink), paint(BLOOD.dark), past(edge, 0.05));
  const object = new Mesh(
    new CylinderGeometry(1.15, 0.8, TALL, 40, 1, true).translate(0, TALL / 2, 0),
    createGlowPaint({
      colorNode: mix(color, paint(BLOOD.bright), past(edge, 0.17)),
      opacityNode: past(edge, 0)
        .mul(smoothstep(0, 0.07, place.y))
        .mul(shown)
        .mul(0.42),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;

  return object;
}

/** Small pink points that leave the ground and disappear over the head. */
function createSparks(age: Amount, shown: Amount): Mesh {
  const place = uv();
  const column = floor(place.x.mul(SPARK_COLUMNS));
  const chance = hash(column.add(3));
  const height = fract(age.mul(chance.mul(0.35).add(0.35)).add(hash(column.add(41))));
  const wide = (Math.PI * 2 * 1.05) / SPARK_COLUMNS;
  const spot = vec2(
    fract(place.x.mul(SPARK_COLUMNS)).sub(chance.mul(0.5).add(0.25)).mul(wide),
    place.y.sub(height).mul(TALL),
  );
  const near = float(SPARK_SIZE).sub(spot.length());
  const object = new Mesh(
    new CylinderGeometry(1.05, 1.05, TALL, 40, 1, true).translate(0, TALL / 2, 0),
    createGlowPaint({
      colorNode: paint(BLOOD.pale),
      opacityNode: past(near, 0).mul(height.oneMinus().mul(2).min(1)).mul(shown),
    }),
  );

  object.renderOrder = DRAW_ORDER.effect;

  return object;
}

/** The circle of light under the boots. */
function createCircle(shown: Amount): Mesh {
  const far = positionGeometry.xy.length();
  const line = ring(far, float(0.93), float(0.022));
  const haze = smoothstep(0.35, 0.93, far).mul(past(far.oneMinus(), 0.05)).mul(0.3);
  const object = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint(BLOOD.bright), paint(BLOOD.pale), line),
      opacityNode: line.mul(0.95).max(haze).mul(shown),
    }),
  );

  object.rotation.x = -Math.PI / 2;
  object.position.y = RING_HEIGHT;
  object.scale.setScalar(RING_METERS);
  object.renderOrder = DRAW_ORDER.mark;

  return object;
}

/** What is around her while the night gives health back for each blow. */
export function createNightAura(): StrikeEffect {
  const age = uniform(0);
  const shown = uniform(0);
  const object = new Group().add(
    createCircle(shown),
    createFlames(age, shown),
    createSparks(age, shown),
  );

  return {
    object,
    show({ x, z, night }, seconds) {
      const left = (night?.steps ?? 0) * STEP_SECONDS;

      age.value += seconds;
      shown.value = MathUtils.damp(
        shown.value,
        Math.min(left / WEAKENS_SECONDS, 1),
        FADE_PER_SECOND,
        seconds,
      );
      object.visible = shown.value > 0.02;
      object.position.set(x, floorHeightAt({ x, z }), z);
    },
  };
}
