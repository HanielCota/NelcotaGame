import { InstancedMesh, PlaneGeometry } from "three";
import {
  cos,
  float,
  fract,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  sin,
  vec3,
} from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { FACING_CAMERA } from "../view/camera";

const SPECKS = 34;
const SIZE = 0.05;
const HIGHEST_METERS = 1.5;
const TURNS_PER_SECOND = 0.42;

interface SpecksLook {
  /** Of the circle, in meters. */
  reach: number;
  tones: readonly [string, string];
}

/** Little diamonds of light that go up slowly from the whole circle while it works. */
export function createRisingSpecks(
  age: Node<"float">,
  shown: Node<"float">,
  { reach, tones: [one, two] }: SpecksLook,
): InstancedMesh {
  const chance = hash(float(instanceIndex));
  const other = hash(float(instanceIndex).add(307));
  const risen = fract(age.mul(TURNS_PER_SECOND).add(chance));
  const angle = other.mul(Math.PI * 2);
  const away = chance
    .mul(7.13)
    .fract()
    .sqrt()
    .mul(reach * 0.95);
  const size = risen.mul(Math.PI).sin().mul(shown);
  const specks = new InstancedMesh(
    new PlaneGeometry(SIZE * 2, SIZE * 2)
      .rotateZ(Math.PI / 4)
      .scale(0.7, 1.3, 1)
      .applyQuaternion(FACING_CAMERA),
    createGlowPaint({
      positionNode: positionGeometry
        .mul(size)
        .add(vec3(sin(angle).mul(away), risen.mul(HIGHEST_METERS), cos(angle).mul(away))),
      colorNode: mix(paint(one), paint(two), other),
    }),
    SPECKS,
  );

  specks.frustumCulled = false; // the paint decides where they are
  specks.renderOrder = DRAW_ORDER.effect;

  return specks;
}
