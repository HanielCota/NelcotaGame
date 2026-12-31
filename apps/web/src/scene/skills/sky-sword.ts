import {
  FALLING_SWORD,
  floorHeightAt,
  type GroundPoint,
  smoothstep as stepOf,
} from "@nelcota/game";
import {
  BackSide,
  FrontSide,
  Group,
  MathUtils,
  Mesh,
  type Object3D,
  PlaneGeometry,
  Vector3,
} from "three";
import {
  mix,
  normalLocal,
  normalWorld,
  positionGeometry,
  positionLocal,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial, type Node, type UniformNode } from "three/webgpu";

import swordUrl from "../../../assets/models/characters/weapons/sword.glb";
import { DRAW_ORDER } from "../drawing/draw-order";
import { loadModel, type PaintedModel } from "../drawing/model";
import { brushNoise, createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";

/** The same sword of the hand, much bigger, and wider than it is long. */
const SIZE = { x: 8, y: 4.4, z: 7 } as const;
const BLADE_END = 0.98; // in the drawing of the sword
const BURIED_METERS = 0.7;
const START_HEIGHT = 13;
const FALL_CURVE = 1.5;

/** Straight up it would look like a post. */
const LEAN = { x: 0.05, z: 0.1 } as const;

const SHIVER_ANGLE = 0.05;
const SHIVER_SPEED = 62;
const SHIVER_FADE = 9;

/** A thread of light shows the way first, and opens until the sword comes through it. */
const TRAIL_LENGTH = 15;
const TRAIL_WIDTH = 2.1;
const THREAD_SHARE = 0.12;
const TRAIL_FADE_SECONDS = 0.35;

const LIGHT_FROM = new Vector3(-0.45, 0.5, 0.75).normalize();
const OUTLINE_WIDTH = 0.009; // in the drawing of the sword

/** A sword of the match, at the moment of the picture. */
export interface ShownSword extends GroundPoint {
  id: string;
  /** Who called it. */
  owner: string;
  /** Seconds since it was called. */
  seconds: number;
}

export interface SkySword {
  object: Object3D;
  show: (sword: ShownSword) => void;
}

interface Life {
  age: UniformNode<"float", number>;
  /** From 0, whole, to 1, all in petals. */
  gone: UniformNode<"float", number>;
}

/** It comes apart from the handle down. Less than 0 is already gone. */
function wholeness({ gone }: Life): Node<"float"> {
  const { x, y, z } = positionGeometry;
  const torn = brushNoise(vec2(x.add(z).mul(14), y.mul(7)))
    .mul(0.4)
    .add(y.div(BLADE_END).clamp(0, 1).mul(0.75));

  return torn.sub(gone.mul(1.3)).add(0.1);
}

/** With transparency, only to be drawn after the night, which must not cover it. */
function createSteel(colorNode: Node<"vec3">, life: Life): MeshBasicNodeMaterial {
  const whole = wholeness(life);
  const burning = smoothstep(0, 0.07, whole.add(step(life.gone, 0.001)));

  return new MeshBasicNodeMaterial({
    transparent: true,
    alphaTest: 0.5,
    side: FrontSide,
    colorNode: mix(paint("#ffd3e4"), colorNode, burning),
    opacityNode: step(0, whole),
  });
}

/** Two flat tones, as if the light came from inside, and a gleam that climbs after the blow. */
function lightSteel({ map }: PaintedModel, { age }: Life): Node<"vec3"> {
  if (map === null) {
    throw new Error(`The model ${swordUrl} has no paint.`);
  }

  const plain = texture(map, uv()).rgb;
  const lit = smoothstep(0, 0.06, normalWorld.dot(vec3(LIGHT_FROM)));
  const dark = plain.mul(0.66).add(paint("#2f6fd0").mul(0.12));
  const steel = mix(dark, plain.mul(1.3).add(vec3(0.02, 0.04, 0.06)), lit);
  const height = positionGeometry.y.div(BLADE_END).oneMinus();
  const away = height.sub(age.mul(1.9).sub(0.25)).abs();
  const gleam = smoothstep(0.05, 0.06, away).oneMinus().mul(step(0, age)).mul(0.85);

  return mix(vec3(1), mix(steel, vec3(1), gleam), smoothstep(-0.1, 0.16, age).mul(0.75).add(0.25));
}

/** The sky that it tears on the way down. */
function createTrail({ age }: Life): Mesh {
  const place = uv();
  const left = smoothstep(0, TRAIL_FADE_SECONDS, age).oneMinus();
  const aside = place.x.sub(0.5).abs().mul(2);

  // Long hairs from top to bottom, like a dry brush.
  const hair = brushNoise(vec2(place.x.mul(11), place.y.mul(1.3).add(age.mul(3))));
  const edge = mix(0.75, 0.3, place.y).mul(left).sub(aside).add(hair.sub(0.5).mul(0.5).mul(left));
  const blue = mix(paint("#3f8fe0"), paint("#9edcff"), past(edge, 0.12));

  const trail = new Mesh(
    new PlaneGeometry(TRAIL_WIDTH, TRAIL_LENGTH).translate(0, TRAIL_LENGTH / 2, 0),
    createGlowPaint({
      colorNode: mix(blue, vec3(1), past(edge, 0.34)),
      opacityNode: past(edge, 0)
        .mul(left)
        .mul(smoothstep(0.55, 1, place.y).oneMinus())
        .mul(0.9),
    }),
  );

  trail.renderOrder = DRAW_ORDER.effect;

  return trail;
}

function heightAt(seconds: number): number {
  const fall = Math.min(seconds / FALLING_SWORD.landsAt, 1);

  return START_HEIGHT * (1 - fall ** FALL_CURVE);
}

function shiverAt(age: number): number {
  return age > 0 ? Math.sin(age * SHIVER_SPEED) * SHIVER_ANGLE * Math.exp(-SHIVER_FADE * age) : 0;
}

/** Loads the sword once, and then makes as many giant ones as the match needs. */
export async function loadSkySword(): Promise<() => SkySword> {
  const model = await loadModel(swordUrl);

  return () => {
    const life: Life = { age: uniform(-1), gone: uniform(0) };
    const ink = createSteel(paint("#173a7d"), life);
    const sword = new Group();
    const object = new Group();
    const trail = createTrail(life);

    ink.side = BackSide;
    ink.positionNode = positionLocal.add(normalLocal.mul(OUTLINE_WIDTH));

    for (const material of [ink, createSteel(lightSteel(model, life), life)]) {
      const part = new Mesh(model.geometry, material);

      part.renderOrder = DRAW_ORDER.front;
      sword.add(part);
    }

    // The tip points down and stays under the ground.
    sword.scale.set(SIZE.x, SIZE.y, SIZE.z);
    sword.rotation.set(0, Math.PI / 2, Math.PI, "YXZ");
    object.add(sword, trail);

    return {
      object,
      show({ x, z, seconds }) {
        const { landsAt, partsAt, seconds: total } = FALLING_SWORD;
        const age = seconds - landsAt;

        life.age.value = age;
        life.gone.value = stepOf(seconds, partsAt, total);
        trail.visible = age < TRAIL_FADE_SECONDS;
        trail.scale.x = MathUtils.lerp(THREAD_SHARE, 1, stepOf(seconds, landsAt * 0.45, landsAt));
        sword.position.y = BLADE_END * SIZE.y - BURIED_METERS + heightAt(seconds);
        object.rotation.set(LEAN.x, 0, LEAN.z + shiverAt(age));
        object.position.set(x, floorHeightAt({ x, z }), z);
      },
    };
  };
}
