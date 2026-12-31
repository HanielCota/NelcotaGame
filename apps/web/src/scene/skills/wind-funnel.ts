import { floorHeightAt, type GroundPoint, smoothstep as stepOf, WIND } from "@nelcota/game";
import {
  atan,
  attribute,
  cos,
  float,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  rotate,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import {
  CylinderGeometry,
  Group,
  InstancedMesh,
  Mesh,
  type Object3D,
  PlaneGeometry,
  type UniformNode,
} from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createFlatPaint } from "../drawing/paint/toon";
import { createPetal } from "../drawing/shapes/petal";

const HEIGHT = 4.8;
const FOOT_RADIUS = 0.4;
const MOUTH_RADIUS = 2.2;
const OPENING = 1.35;
const FULL_TURN = Math.PI * 2;

const GROW_SECONDS = 0.35;
const FADE_SECONDS = 0.5;
const GROUND_HEIGHT = 0.1;

const FOAM = "#fffdf2";
const SHADE = "#a9ddd3";
const INK = "#2a7f86";

/** A darker wall inside, that turns faster, and the one in front. */
const WALLS = [
  { size: 0.72, spin: 9.5, cover: 0.44, strength: 0.6, light: SHADE, dark: "#5fb3ae" },
  { size: 1, spin: 7, cover: 0.47, strength: 0.86, light: FOAM, dark: SHADE },
] as const;

const LEAVES = 40;
const LEAF_TONES = ["#74bd42", "#96cf52", "#ffc93a", "#e08a35", "#f79cc0"] as const;

/** A whirlwind of the match, at the moment of the picture. */
export interface ShownWind extends GroundPoint {
  /** Seconds since it was born. */
  seconds: number;
}

export interface WindFunnel {
  object: Object3D;
  show: (wind: ShownWind) => void;
}

interface Life {
  age: UniformNode<"float", number>;
  /** From 0 to 1 while it is born. */
  grown: UniformNode<"float", number>;
  /** From 1 to 0 while it comes apart. */
  left: UniformNode<"float", number>;
}

function createWall(wall: (typeof WALLS)[number], { age, grown, left }: Life): Mesh {
  const place = uv();
  const angle = place.x.mul(FULL_TURN);
  const height = place.y;
  const wave = sin(angle.mul(3).add(height.mul(7)).sub(age.mul(9)))
    .mul(0.06)
    .add(1);
  const radius = mix(FOOT_RADIUS, MOUTH_RADIUS, height.max(0.0001).pow(OPENING))
    .mul(wall.size)
    .mul(grown)
    .mul(wave);
  const sway = height.mul(0.2);

  // Read around a circle, so the ribbons have no seam where the wall closes.
  const turned = angle.add(height.mul(4.6)).sub(age.mul(wall.spin));
  const ribbon = brushNoise(
    onCircle(turned)
      .mul(0.85)
      .add(vec2(height.mul(8.5).sub(age.mul(1.3)), height.mul(5))),
  );
  const torn = smoothstep(0.72, 1, height).mul(0.3).add(left.oneMinus().mul(0.75));
  const edge = ribbon.sub(1 - wall.cover).sub(torn);
  const lit = mix(paint(wall.dark), paint(wall.light), past(edge, 0.12));

  const mesh = new Mesh(
    new CylinderGeometry(1, 1, 1, 56, 22, true),
    createGlowPaint({
      positionNode: vec3(
        sin(angle)
          .mul(radius)
          .add(sin(height.mul(3.2).sub(age.mul(4.2))).mul(sway)),
        height.mul(HEIGHT).mul(grown),
        cos(angle)
          .mul(radius)
          .add(cos(height.mul(2.7).sub(age.mul(3.6))).mul(sway)),
      ),
      colorNode: mix(paint(INK), lit, past(edge, 0.03)),
      opacityNode: past(edge, 0).mul(wall.strength),
    }),
  );

  mesh.renderOrder = DRAW_ORDER.effect;

  return mesh;
}

/** Arms of dust that turn on the ground and show how far the wind reaches. */
function createGroundSwirl({ age, grown, left }: Life): Mesh {
  const spot = positionGeometry.xy;
  const reach = spot.length().div(grown.max(0.001));
  const arm = sin(atan(spot.x, spot.y).mul(4).add(reach.add(0.08).log().mul(5.5)).sub(age.mul(8)))
    .mul(0.5)
    .add(0.5);
  const width = mix(0.35, 0.8, reach).add(left.oneMinus().mul(0.6));
  const fade = smoothstep(0.08, 0.25, reach).mul(smoothstep(0.8, 1, reach).oneMinus());

  const mesh = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      color: FOAM,
      opacityNode: past(arm.sub(width), 0).mul(fade).mul(0.7),
    }),
  );

  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = GROUND_HEIGHT;
  mesh.scale.setScalar(WIND.reach);
  mesh.renderOrder = DRAW_ORDER.mark;

  return mesh;
}

/** Leaves and petals that climb around the funnel, again and again. */
function createLeaves({ age, grown, left }: Life): InstancedMesh {
  const pick = (key: number, lowest: number, highest: number): ReturnType<typeof hash> =>
    hash(float(instanceIndex).add(key))
      .mul(highest - lowest)
      .add(lowest);
  const amount = grown.mul(left);
  const start = pick(100, 0, FULL_TURN);
  const climb = age
    .mul(pick(200, 0.45, 0.8))
    .add(pick(300, 0, 1))
    .fract();
  const angle = start.add(age.mul(pick(400, 5, 8)));
  const radius = mix(FOOT_RADIUS, MOUTH_RADIUS, climb.max(0.0001).pow(OPENING))
    .mul(pick(500, 1, 1.3))
    .mul(amount);
  const size = pick(600, 0.7, 1.4)
    .mul(amount)
    .mul(smoothstep(0, 0.08, climb))
    .mul(smoothstep(0.85, 1, climb).oneMinus());
  const turned = rotate(
    positionGeometry.mul(size),
    vec3(age.mul(7).add(start), angle, age.mul(5).add(start.mul(3))),
  );

  const leaves = new InstancedMesh(
    createPetal(),
    createFlatPaint({
      positionNode: turned.add(
        vec3(
          sin(angle).mul(radius),
          climb.mul(HEIGHT).mul(amount).add(0.1),
          cos(angle).mul(radius),
        ),
      ),
      colorNode: LEAF_TONES.slice(1)
        .reduce(
          (tone, code, index) =>
            mix(
              tone,
              paint(code),
              hash(float(instanceIndex).add(index * 70))
                .step(0.75)
                .oneMinus(),
            ),
          paint(LEAF_TONES[0]),
        )
        .mul(attribute<"vec3">("color", "vec3")),
    }),
    LEAVES,
  );

  leaves.renderOrder = DRAW_ORDER.effect;

  return leaves;
}

/** Drawn only from the whirlwind of the match, so both always agree. */
export function createWindFunnel(): WindFunnel {
  const life: Life = { age: uniform(0), grown: uniform(0), left: uniform(1) };
  const object = new Group();
  const parts = [
    createGroundSwirl(life),
    ...WALLS.map((wall) => createWall(wall, life)),
    createLeaves(life),
  ];

  for (const part of parts) {
    part.frustumCulled = false; // the paint decides where it is
    object.add(part);
  }

  return {
    object,
    show({ x, z, seconds }) {
      life.age.value = seconds;
      life.grown.value = stepOf(seconds, 0, GROW_SECONDS);
      life.left.value = 1 - stepOf(seconds, WIND.seconds - FADE_SECONDS, WIND.seconds);
      object.position.set(x, floorHeightAt({ x, z }), z);
    },
  };
}
