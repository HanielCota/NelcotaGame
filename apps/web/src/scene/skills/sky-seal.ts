import {
  FALLING_SWORD,
  floorHeightAt,
  type GroundPoint,
  smoothstep as stepOf,
} from "@nelcota/game";
import { CylinderGeometry, Group, Mesh, type Object3D, PlaneGeometry } from "three";
import {
  atan,
  float,
  floor,
  fract,
  hash,
  mix,
  positionGeometry,
  select,
  smoothstep,
  step,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from "three/tsl";
import type { Node, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";

/** The cracks go a little past the reach of the blow. */
const PAST_THE_REACH = 1.4;
const SEAL_HEIGHT = 0.12;
const OPEN_SECONDS = 0.3;

const WAVE_SECONDS = 0.5;
const WAVE_HEIGHT = 2.1;
const FULL_TURN = Math.PI * 2;

const DEEP = "#1f5fb8";
const BLUE = "#5db8f5";
const LIGHT = "#d8f3ff";

/** The mark of a sword that comes, or that already fell. */
export interface ShownSeal extends GroundPoint {
  /** Seconds since somebody raised the blades. */
  gestureSeconds: number;
  /** Seconds since the sword was called. 0 before that. */
  seconds: number;
}

export interface SkySeal {
  object: Object3D;
  show: (seal: ShownSeal) => void;
}

interface Life {
  /** From 0 to 1 while the circle is drawn on the ground. */
  open: UniformNode<"float", number>;
  /** From 0, called, to 1, on the ground. */
  fall: UniformNode<"float", number>;
  /** Seconds since it landed, and less than 0 before that. */
  age: UniformNode<"float", number>;
  /** From 1 to 0 while the cracks close. */
  left: UniformNode<"float", number>;
}

const spot = positionGeometry.xy.mul(PAST_THE_REACH);
const reach = spot.length();
const angle = atan(spot.x, spot.y).add(Math.PI);

/** The circle that warns where it lands, with a star that turns while the sword falls. */
function drawWarning({ open, fall }: Life): Node<"vec4"> {
  const spin = angle.add(fall.mul(1.6));
  const points = fract(spin.mul(8 / FULL_TURN))
    .sub(0.5)
    .abs()
    .mul(2)
    .pow(3);
  const star = smoothstep(0, 0.02, reach.sub(mix(0.42, 0.74, points))).oneMinus();
  const hollow = smoothstep(0, 0.02, reach.sub(mix(0.36, 0.66, points))).oneMinus();
  const ticks = step(0.5, fract(spin.mul(16 / FULL_TURN)));
  const circles = ring(reach, float(0.97), float(0.02)).max(
    ring(reach, float(0.85), float(0.035)).mul(ticks),
  );
  const lines = circles.max(star.sub(hollow)).mul(step(angle, open.mul(6.3)));
  const glow = smoothstep(0.9, 1, reach).oneMinus().mul(0.28).mul(open);
  const shade = smoothstep(fall.mul(0.32).sub(0.05), fall.mul(0.32).add(0.01), reach)
    .oneMinus()
    .mul(fall);
  const light = mix(paint(DEEP), paint(LIGHT), lines);

  return vec4(
    mix(light, paint("#122a5c"), shade.mul(lines.oneMinus())),
    lines.max(glow).max(shade.mul(0.6)),
  );
}

interface Crack {
  slices: number;
  aside: number;
  start: number;
  width: number;
}

/** One broken line in each slice of the circle, thinner toward its end. */
function crack({ age, left }: Life, { slices, aside, start, width }: Crack): Node<"float"> {
  const turned = angle.add(aside).div(FULL_TURN).mul(slices);
  const slice = floor(turned);
  const chance = hash(slice.add(slices * 100));
  const place = reach.mul(8).add(chance.mul(5));
  const bend = mix(
    hash(floor(place).add(slice.mul(37)).add(slices)),
    hash(floor(place).add(1).add(slice.mul(37)).add(slices)),
    fract(place),
  ).sub(0.5);
  const away = fract(turned)
    .sub(0.5)
    .sub(bend.mul(0.5))
    .abs()
    .div(slices)
    .mul(FULL_TURN)
    .mul(reach);
  const end = mix(0.55, 1.3, chance)
    .mul(smoothstep(-0.02, 0.14, age))
    .max(start + 0.01);
  const body = smoothstep(start, end, reach).oneMinus().mul(width).mul(left);

  return smoothstep(body, body.add(0.012), away)
    .oneMinus()
    .mul(step(start, reach))
    .mul(step(0.002, body));
}

/** The ground breaks, with light coming from below, and a circle runs away from the blow. */
function drawBreak(life: Life): Node<"vec4"> {
  const { age, left } = life;
  const wide = crack(life, { slices: 9, aside: 0, start: 0, width: 0.085 }).max(
    crack(life, { slices: 17, aside: 0.5, start: 0.34, width: 0.045 }),
  );
  const thin = crack(life, { slices: 9, aside: 0, start: 0, width: 0.04 }).max(
    crack(life, { slices: 17, aside: 0.5, start: 0.34, width: 0.016 }),
  );
  const burnt = smoothstep(0.15, 0.95, reach.add(brushNoise(spot.mul(3)).mul(0.3)))
    .oneMinus()
    .mul(0.5)
    .mul(left);
  const spread = smoothstep(0, WAVE_SECONDS, age);
  const wave = ring(
    reach,
    mix(0.15, 1.3, spread.max(0.0001).sqrt()),
    spread.oneMinus().mul(0.08),
  ).mul(step(spread, 0.97));
  const inside = mix(vec3(1), paint(BLUE), smoothstep(0.2, 1.1, age));
  const stone = mix(mix(paint("#1a2f63"), paint(DEEP), wide), inside, thin);

  return vec4(mix(stone, vec3(1), wave), wide.max(burnt).max(wave));
}

function createSeal(life: Life): Mesh {
  const mark = select(life.age.lessThan(0), drawWarning(life), drawBreak(life)).toVar();
  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({ colorNode: mark.xyz, opacityNode: mark.w }),
  );

  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = SEAL_HEIGHT;
  mesh.scale.setScalar(FALLING_SWORD.reach * PAST_THE_REACH);
  mesh.renderOrder = DRAW_ORDER.mark;

  return mesh;
}

/** A crown of painted air that opens from the blow. */
function createWave({ age }: Life): Mesh {
  const wall = uv();
  const share = age.div(WAVE_SECONDS).clamp(0.0001, 1);
  const opened = share.oneMinus().pow(3).oneMinus();
  const around = wall.x.mul(FULL_TURN);
  const height = share.pow(0.55).mul(Math.PI).sin().mul(WAVE_HEIGHT);
  const radius = mix(0.5, FALLING_SWORD.reach * 1.12, opened).add(wall.y.mul(0.7));

  // Read around a circle, so the wall has no seam.
  const flame = brushNoise(
    onCircle(around)
      .mul(7)
      .add(vec2(0, wall.y.mul(0.9).sub(age.mul(2)))),
  );
  const edge = flame.mul(1.15).sub(wall.y.mul(0.85)).sub(share.mul(0.55));
  const blue = mix(paint(DEEP), paint(BLUE), past(edge, 0.05));
  const light = mix(blue, paint(LIGHT), past(edge, 0.2));

  const mesh = new Mesh(
    new CylinderGeometry(1, 1, 1, 72, 8, true),
    createGlowPaint({
      positionNode: vec3(around.sin().mul(radius), wall.y.mul(height), around.cos().mul(radius)),
      colorNode: mix(light, vec3(1), past(edge, 0.42)),
      opacityNode: past(edge, 0).mul(0.92),
    }),
  );

  mesh.renderOrder = DRAW_ORDER.effect;
  mesh.frustumCulled = false; // the paint decides where it is

  return mesh;
}

/** Everything that the sword of the sky does to the ground. */
export function createSkySeal(): SkySeal {
  const life: Life = { open: uniform(0), fall: uniform(0), age: uniform(-1), left: uniform(1) };
  const object = new Group();
  const wave = createWave(life);

  object.add(createSeal(life), wave);

  return {
    object,
    show({ x, z, gestureSeconds, seconds }) {
      const { landsAt, partsAt, seconds: total } = FALLING_SWORD;
      const age = seconds - landsAt;

      life.open.value = stepOf(gestureSeconds, 0, OPEN_SECONDS);
      life.fall.value = Math.min(seconds / landsAt, 1);
      life.age.value = age;
      life.left.value = 1 - stepOf(seconds, partsAt, total);
      wave.visible = age >= 0 && age < WAVE_SECONDS;
      object.position.set(x, floorHeightAt({ x, z }), z);
    },
  };
}
