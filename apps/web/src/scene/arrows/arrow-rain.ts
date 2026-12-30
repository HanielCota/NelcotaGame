import {
  floorHeightAt,
  type GroundPoint,
  type RainKind,
  RAINS,
  smoothstep as stepOf,
} from "@nelcota/game";
import {
  atan,
  attribute,
  float,
  fract,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  vec3,
} from "three/tsl";
import {
  Group,
  InstancedMesh,
  Mesh,
  type Object3D,
  PlaneGeometry,
  type UniformNode,
} from "three/webgpu";

import { type ArrowStyle, createArrowShape } from "../characters/weapons/arrow-shape";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past, ring } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { createFlatPaint } from "../drawing/paint/toon";
import { createIceField } from "./ice-field";

const FULL_TURN = Math.PI * 2;
const ARROW_SIZE = 1.9;
const FALL_METERS_PER_SECOND = 26;

/** From here down they are seen, above the window. */
const HIGHEST_METERS = 9;

/** The tip goes this deep into the ground, and stays there for a while. */
const DEEP_METERS = 0.35;
const STUCK_SECONDS = 0.55;
const SINK_SECONDS = 0.18;

const GROUND_HEIGHT = 0.1;
const OPEN_SECONDS = 0.25;
const FADE_SECONDS = 0.25;

interface RainLook {
  style: ArrowStyle;
  arrows: number;
  /** When the first arrow and the last one touch the ground. */
  lands: readonly [first: number, last: number];
  color: string;
}

const LOOKS: Record<RainKind, RainLook> = {
  arrowRain: {
    style: "wood",
    arrows: 54,
    lands: [RAINS.arrowRain.fallsAt, RAINS.arrowRain.lastHitAt],
    color: "#0f9c88",
  },
  // They fall together, and the ice comes with the last ones.
  iceRain: {
    style: "ice",
    arrows: 72,
    lands: [RAINS.iceRain.fallsAt - 0.24, RAINS.iceRain.fallsAt + 0.04],
    color: "#2f8fe0",
  },
};

/** A rain of the match, at the moment of the picture. */
export interface ShownRain extends GroundPoint {
  id: string;
  kind: RainKind;
  /** Seconds since the arrows left the bow. */
  seconds: number;
}

export interface RainDrawing {
  object: Object3D;
  show: (rain: ShownRain) => void;
}

interface Life {
  age: UniformNode<"float", number>;
  /** From 0 to 1 while the circle is drawn, and back to 0 at the end. */
  shown: UniformNode<"float", number>;
}

/** Each arrow has its own moment and its own place, always the same for the same number. */
function createFallingArrows(kind: RainKind, { age }: Life): InstancedMesh {
  const { style, arrows: count, lands } = LOOKS[kind];
  const chance = (key: number): ReturnType<typeof hash> => hash(float(instanceIndex).add(key));
  const landsAt = mix(...lands, chance(11));
  const angle = chance(37).mul(FULL_TURN);
  const away = chance(71)
    .sqrt()
    .mul(RAINS[kind].reach * 0.94);
  const height = landsAt.sub(age).max(0).mul(FALL_METERS_PER_SECOND);
  const stuck = age.sub(landsAt).sub(STUCK_SECONDS);
  const size = smoothstep(0, SINK_SECONDS, stuck)
    .oneMinus()
    .mul(step(height, HIGHEST_METERS))
    .mul(ARROW_SIZE);
  const lean = vec3(chance(5).sub(0.5).mul(0.16), 1, chance(6).sub(0.5).mul(0.16));

  // The arrow of the hand points to +Z. Here its tip goes down, a little to one side.
  const turned = vec3(positionGeometry.x, 0, positionGeometry.y).add(
    lean.mul(positionGeometry.z.negate().add(0.9)),
  );

  const arrows = new InstancedMesh(
    createArrowShape(style),
    createFlatPaint({
      positionNode: turned
        .mul(size)
        .add(vec3(angle.sin().mul(away), height.sub(DEEP_METERS), angle.cos().mul(away))),
      colorNode: attribute<"vec3">("color", "vec3"),
    }),
    count,
  );

  arrows.frustumCulled = false; // the paint decides where they are

  return arrows;
}

/** The circle that shows where they fall. */
function createTarget(kind: RainKind, { age, shown }: Life): Mesh {
  const spot = positionGeometry.xy;
  const reach = spot.length();
  const angle = atan(spot.x, spot.y).add(age.mul(0.7));
  const ticks = step(0.4, fract(angle.mul(12 / FULL_TURN)));
  const lines = ring(reach, float(0.96), float(0.025)).max(
    ring(reach, float(0.84), float(0.03)).mul(ticks),
  );
  const fill = past(reach.negate(), -0.96).mul(mix(0.08, 0.3, reach));
  const target = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(paint(LOOKS[kind].color), paint("#fff3d6"), lines),
      opacityNode: lines.mul(0.92).max(fill).mul(shown),
    }),
  );

  target.rotation.x = -Math.PI / 2;
  target.position.y = GROUND_HEIGHT;
  target.scale.setScalar(RAINS[kind].reach);
  target.renderOrder = DRAW_ORDER.mark;

  return target;
}

/** Arrows that come down on one place and stay in the ground for a moment. The ones of ice freeze it. */
export function createArrowRain(kind: RainKind): RainDrawing {
  const { fallsAt, reach, seconds: lasts } = RAINS[kind];
  const ice = kind === "iceRain" ? createIceField(reach) : null;
  const object = new Group();
  const life: Life = { age: uniform(0), shown: uniform(0) };

  object.add(createFallingArrows(kind, life), createTarget(kind, life));

  if (ice !== null) {
    object.add(ice.object);
  }

  return {
    object,
    show({ x, z, seconds }) {
      life.age.value = seconds;
      life.shown.value =
        stepOf(seconds, 0, OPEN_SECONDS) * (1 - stepOf(seconds, lasts - FADE_SECONDS, lasts));
      object.position.set(x, floorHeightAt({ x, z }), z);
      ice?.show({ seconds: seconds - fallsAt, lasts: lasts - fallsAt });
    },
  };
}
