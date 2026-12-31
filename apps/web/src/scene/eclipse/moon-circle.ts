import { floorHeightAt, LUNAR_FIELD, type LunarField, smoothstep as stepOf } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import {
  atan,
  cos,
  float,
  fract,
  mix,
  positionGeometry,
  rotate,
  sin,
  smoothstep,
  step,
  uniform,
  vec2,
} from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { drawFourStar, ECLIPSE } from "./eclipse-paint";

/** The drawing goes a little past the border, because the moons run over it. */
const PAST_THE_REACH = 1.2;
const HEIGHT = 0.13;

/** In shares of the reach. The line of the border ends exactly where the circle works. */
const LINE = 0.024;
const MOON = 0.13;

const TICKS = 24;

export type ShownField = LunarField & { seconds: number };

export interface MoonCircle {
  object: Mesh;
  show: (field: ShownField) => void;
}

interface Life {
  /** From 0, both moons far behind, to 1, together. */
  closed: UniformNode<"float", number>;
  /** 1 while it works. */
  active: UniformNode<"float", number>;
  left: UniformNode<"float", number>;
  age: UniformNode<"float", number>;
}

const spot = positionGeometry.xy.mul(PAST_THE_REACH);
const reach = spot.length();
const angle = atan(spot.x, spot.y); // 0 where the moons start

/** Half a moon that runs to one side. Together, the two are one full moon. */
function drawMoon({ closed }: Life, side: 1 | -1): Node<"float"> {
  const at = closed.mul(Math.PI * side);
  const middle = vec2(sin(at), cos(at)).mul(1 - LINE);
  const ahead = vec2(cos(at), sin(at).negate()).mul(side);
  const place = spot.sub(middle);
  const disc = float(MOON).sub(place.length());
  // What is cut out of the disc goes away as they meet.
  const cut = float(MOON * 0.92).sub(
    place.sub(ahead.mul(mix(MOON * 0.75, MOON * 2.2, closed))).length(),
  );

  return past(disc, 0).mul(past(cut, 0).oneMinus());
}

function paintCircle(life: Life): ReturnType<typeof createGlowPaint> {
  const { closed, active, left, age } = life;
  const drawn = past(closed.mul(Math.PI + 0.01).sub(angle.abs()), 0);
  const border = ring(reach, float(1 - LINE), float(LINE)).mul(drawn);
  const turned = fract(angle.add(age.mul(0.5)).mul(TICKS / (Math.PI * 2)));
  const ticks = ring(reach, float(0.86), float(0.028)).mul(step(0.62, turned));
  const thin = ring(reach, float(0.78), float(0.01));
  const slow = rotate(spot, age.mul(-0.35));
  const star = drawFourStar(slow, 0.78);
  const hollow = past(star, 0).sub(past(star, 0.05));
  const small = drawFourStar(rotate(slow, float(Math.PI / 4)), 0.5);
  const lines = ticks.max(thin).max(hollow).max(past(small, 0).mul(0.8)).mul(active).mul(0.8);
  const inside = step(reach, 1);
  const rim = smoothstep(0.3, 1, reach).pow(2).mul(0.5).add(0.16);
  // When the moons meet, a wave of light goes to the middle.
  const wave = ring(reach, smoothstep(0, 0.35, age).oneMinus(), float(0.05))
    .mul(step(0.001, age))
    .mul(step(age, 0.34));
  const moons = drawMoon(life, 1).max(drawMoon(life, -1));
  const white = border.max(moons).max(wave);

  return createGlowPaint({
    colorNode: mix(
      mix(paint(ECLIPSE.deep), paint(ECLIPSE.pale), lines),
      paint(ECLIPSE.light),
      white,
    ),
    opacityNode: rim.mul(inside).mul(active).max(lines.mul(inside)).max(white).mul(left),
  });
}

/** Two moons draw a circle on the ground, and what crosses it gets their seal while they shine. */
export function createMoonCircle(): MoonCircle {
  const life: Life = { closed: uniform(0), active: uniform(0), left: uniform(1), age: uniform(0) };
  const object = new Mesh(new PlaneGeometry(2, 2), paintCircle(life));

  object.rotation.x = -Math.PI / 2;
  object.scale.setScalar(LUNAR_FIELD.reach * PAST_THE_REACH);
  object.renderOrder = DRAW_ORDER.mark;

  return {
    object,
    show({ x, z, seconds }) {
      const { closesAt, activeSeconds, fadeSeconds } = LUNAR_FIELD;
      const endsAt = closesAt + activeSeconds;

      life.closed.value = stepOf(seconds, 0, closesAt);
      life.active.value = Number(seconds >= closesAt);
      life.age.value = Math.max(seconds - closesAt, 0);
      life.left.value = 1 - stepOf(seconds, endsAt, endsAt + fadeSeconds);
      object.position.set(x, floorHeightAt({ x, z }) + HEIGHT, z);
    },
  };
}
