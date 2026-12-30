import { floorHeightAt, type GroundPoint, ICE_RAIN } from "@nelcota/game";
import { Matrix4, PlaneGeometry } from "three";
import {
  atan,
  float,
  fract,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  smoothstep,
  step,
  uniform,
  uv,
  vec3,
} from "three/tsl";
import { Group, InstancedMesh, Mesh, type Node, type UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createGlowPaint, past, ring } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { createLanceShape, LANCE_METERS } from "../ice-lance";
import { createHardIce, ICE, type Moves } from "../ice-paint";
import { drawSnowflake } from "../snowflake";
import { createIceField } from "./ice-field";

const FULL_TURN = Math.PI * 2;
const { reach: REACH, fallsAt: FALLS_AT, seconds: LASTS } = ICE_RAIN;

const LANCES = 40;
const LANCE_SIZE = 1.5;
const FALL_METERS_PER_SECOND = 34;

/** From here down they are seen, above the window. */
const HIGHEST_METERS = 11;

/** The first ones and the last ones touch the ground around the moment of the blow. */
const FIRST_AT = FALLS_AT - 0.2;
const LAST_AT = FALLS_AT + 0.1;

const DEEP_METERS = 0.3;
const STUCK_SECONDS = 0.7;
const SINK_SECONDS = 0.2;

const STREAK_METERS = 4.5;
const STREAK_WIDTH = 0.34;
const STREAK_FADE = 0.12;

const RUNE_HEIGHT = 0.1;
const OPEN_SECONDS = 0.3;

/** A rain of the match, at the moment of the picture. */
export interface ShownRain extends GroundPoint {
  id: string;
  /** Seconds since the arrows left the bow. */
  seconds: number;
}

interface RainDrawing {
  object: Group;
  show: (rain: ShownRain) => void;
}

type Seconds = UniformNode<"float", number>;

interface Fall {
  /** Where its point is. */
  place: Node<"vec3">;
  /** Seconds since it touched the ground, and less than 0 before that. */
  since: Node<"float">;
  /** 0 before it enters the window and after it goes. */
  size: Node<"float">;
}

/** Each lance has its own moment and its own place, always the same for the same number. */
function followFall(age: Seconds): Fall {
  const chance = (key: number): Node<"float"> => hash(float(instanceIndex).add(key));
  const since = age.sub(mix(FIRST_AT, LAST_AT, chance(11)));
  const angle = chance(37).mul(FULL_TURN);
  const away = chance(71)
    .sqrt()
    .mul(REACH * 0.92);
  const height = since.negate().max(0).mul(FALL_METERS_PER_SECOND);
  const sunk = smoothstep(STUCK_SECONDS, STUCK_SECONDS + SINK_SECONDS, since);

  return {
    place: vec3(angle.sin().mul(away), height, angle.cos().mul(away)),
    since,
    size: sunk.oneMinus().mul(step(height, HIGHEST_METERS)),
  };
}

/** They all come from the same side of the sky, so the fall reads as one gesture. */
const SLANT = vec3(0.24, 1, -0.1);

function createLances({ place, size }: Fall): Group {
  // The point is at the origin and looks down.
  const shape = createLanceShape(
    new Matrix4()
      .makeTranslation(0, LANCE_METERS, 0)
      .multiply(new Matrix4().makeRotationX(Math.PI)),
  );
  const moves: Moves = (corner) =>
    vec3(corner.x, 0, corner.z)
      .add(SLANT.mul(corner.y))
      .mul(size.mul(LANCE_SIZE))
      .add(place)
      .sub(vec3(0, DEEP_METERS, 0));
  const lances = new Group();

  for (const part of createHardIce(shape, { moves }).children) {
    if (part instanceof Mesh) {
      const copies = new InstancedMesh(shape, part.material, LANCES);

      copies.renderOrder = part.renderOrder;
      copies.frustumCulled = false; // the paint decides where they are
      lances.add(copies);
    }
  }

  return lances;
}

/** The light that each one leaves in the air. */
function createStreaks({ place, since, size }: Fall): InstancedMesh {
  const spot = uv();
  const aside = spot.x.sub(0.5).abs().mul(2);
  const inside = spot.y.oneMinus().pow(0.7).sub(aside);
  const left = smoothstep(0, STREAK_FADE, since).oneMinus();
  const streaks = new InstancedMesh(
    new PlaneGeometry(STREAK_WIDTH, STREAK_METERS).translate(0, STREAK_METERS / 2 + 0.6, 0),
    createGlowPaint({
      positionNode: vec3(positionGeometry.x.mul(left), 0, 0)
        .add(SLANT.mul(positionGeometry.y))
        .mul(size)
        .add(place),
      colorNode: mix(paint(ICE.blue), vec3(1), past(inside, 0.45)),
      opacityNode: past(inside, 0).mul(spot.y.oneMinus()).mul(0.9),
    }),
    LANCES,
  );

  streaks.renderOrder = DRAW_ORDER.effect;
  streaks.frustumCulled = false;

  return streaks;
}

/** The circle that shows where they fall, with a snowflake that closes until the blow. */
function createRune(age: Seconds): Mesh {
  const spot = positionGeometry.xy;
  const far = spot.length();
  const angle = atan(spot.x, spot.y);
  const open = smoothstep(0, OPEN_SECONDS, age);
  const coming = age.div(FALLS_AT).clamp(0, 1);
  const ticks = step(0.35, fract(angle.add(age).mul(24 / FULL_TURN)));
  const lines = ring(far, open.mul(0.965), float(0.022))
    .max(ring(far, open.mul(0.87), float(0.016)).mul(ticks))
    .max(past(drawSnowflake(spot.div(open.mul(0.8).add(0.01)), 0.022, age.mul(1.4)), 0))
    .max(ring(far, mix(1, 0.1, coming), float(0.02)).mul(step(coming, 0.98)));
  const fill = past(open.mul(0.965).sub(far), 0).mul(mix(0.74, 0.88, far));
  const left = smoothstep(FALLS_AT, FALLS_AT + 0.12, age).oneMinus();
  const rune = new Mesh(
    new PlaneGeometry(2, 2),
    createGlowPaint({
      colorNode: mix(mix(paint(ICE.blue), paint(ICE.deep), far), paint("#f6fdff"), lines),
      opacityNode: lines.max(fill).mul(left),
    }),
  );

  rune.rotation.x = -Math.PI / 2;
  rune.position.y = RUNE_HEIGHT;
  rune.scale.setScalar(REACH);
  rune.renderOrder = DRAW_ORDER.mark;

  return rune;
}

/** Lances of ice that fall together on one place and freeze it. */
export function createBlizzard(): RainDrawing {
  const age = uniform(0);
  const fall = followFall(age);
  const field = createIceField(REACH);
  const object = new Group();

  object.add(createRune(age), createLances(fall), createStreaks(fall), field.object);

  return {
    object,
    show({ x, z, seconds }) {
      age.value = seconds;
      object.position.set(x, floorHeightAt({ x, z }), z);
      field.show({ seconds: seconds - FALLS_AT, lasts: LASTS - FALLS_AT });
    },
  };
}
