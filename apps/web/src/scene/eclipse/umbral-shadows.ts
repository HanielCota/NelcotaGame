import { UMBRAL_STEP } from "@nelcota/game";
import { Group, InstancedMesh, type Object3D, PlaneGeometry, SkinnedMesh, Vector3 } from "three";
import {
  attribute,
  float,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  rotate,
  smoothstep,
  step,
  uniform,
  vec3,
} from "three/tsl";
import { InstancedBufferAttribute, type UniformNode } from "three/webgpu";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { FACING_CAMERA } from "../view/camera";
import { ECLIPSE } from "./eclipse-paint";

/** When each shadow is left, in seconds. The first one is where she was. */
const LEFT_AT = [0, UMBRAL_STEP.slidesFor * 0.42] as const;

const MOST_PIECES = 700;

/** The body, as the camera sees it, is cut in squares of this size. In meters. */
const PIECE_METERS = 0.085;

/** They touch the next ones, so the shadow starts whole. */
const PIECE_SIZE = PIECE_METERS * 1.9;
const LASTS = 0.6;

/** The body is whole for a moment, and then the pieces leave. */
const WHOLE_SHARE = 0.18;

interface Shadow {
  pieces: InstancedMesh;
  /** Where each piece was on the body, in the world. */
  places: InstancedBufferAttribute;
  /** From 0 to 1, and 1 when there is nothing to see. */
  age: UniformNode<"float", number>;
}

function isSkin(part: Object3D): part is SkinnedMesh {
  return part instanceof SkinnedMesh;
}

function createShadow(): Shadow {
  const age = uniform(1);
  const chance = hash(float(instanceIndex));
  const other = hash(float(instanceIndex).add(911));
  const gone = smoothstep(float(WHOLE_SHARE).add(chance.mul(0.2)), 1, age);
  const turn = vec3(gone.mul(chance.mul(5)), gone.mul(other.mul(4)), 0);
  const drift = vec3(chance.sub(0.5), other.mul(0.9).add(0.15), chance.mul(7).sin().mul(0.5)).mul(
    gone.mul(gone).mul(1.5),
  );
  const size = gone.oneMinus();
  // A few of them are thin lines of energy, which get longer as they go up.
  const isLine = step(0.9, chance);
  const long = mix(1, gone.mul(5).add(1), isLine);
  const shape = vec3(mix(1, 0.22, isLine), long, long);
  const tone = mix(paint(ECLIPSE.deep), paint(ECLIPSE.violet), step(0.55, chance));
  const places = new InstancedBufferAttribute(new Float32Array(MOST_PIECES * 3), 3);
  const pieces = new InstancedMesh(
    // A diamond that looks at the camera, which never turns.
    new PlaneGeometry(PIECE_SIZE, PIECE_SIZE)
      .rotateZ(Math.PI / 4)
      .scale(0.8, 1, 1)
      .applyQuaternion(FACING_CAMERA)
      .setAttribute("start", places),
    createGlowPaint({
      positionNode: rotate(positionGeometry.mul(size).mul(shape), turn.mul(isLine.oneMinus()))
        .add(attribute<"vec3">("start", "vec3"))
        .add(drift),
      colorNode: mix(
        mix(tone, paint(ECLIPSE.pale), gone.max(step(0.7, other).mul(0.7))),
        paint(ECLIPSE.light),
        isLine.max(step(0.92, other)),
      ),
      opacityNode: mix(0.62, 0.85, gone),
    }),
    MOST_PIECES,
  );

  pieces.renderOrder = DRAW_ORDER.effect;
  pieces.frustumCulled = false; // it stays where she was, and she is somewhere else

  return { pieces, places, age };
}

const corner = new Vector3();
const seen = new Vector3();
const TO_PICTURE = FACING_CAMERA.clone().invert();

/** Puts one piece on each part of the body, as it is in this instant. */
function takeShape(body: Object3D, { pieces, places }: Shadow): void {
  const taken = new Set<string>();

  body.updateWorldMatrix(true, false);
  body.updateMatrixWorld(true); // only this one also moves the skin, and not twice
  body.traverse((part) => {
    if (!isSkin(part)) {
      return;
    }

    const { count } = part.geometry.getAttribute("position");

    for (let index = 0; index < count && taken.size < MOST_PIECES; index += 1) {
      part.getVertexPosition(index, corner).applyMatrix4(part.matrixWorld);

      seen.copy(corner).applyQuaternion(TO_PICTURE);

      const box = `${Math.round(seen.x / PIECE_METERS)},${Math.round(seen.y / PIECE_METERS)}`;

      if (!taken.has(box)) {
        places.setXYZ(taken.size, corner.x, corner.y, corner.z);
        taken.add(box);
      }
    }
  });
  pieces.count = taken.size;
  places.needsUpdate = true;
}

/** The violet shadows that the step leaves behind, which break into pieces. They hurt nobody. */
export function createUmbralShadows(body: Object3D): StrikeEffect {
  const shadows = LEFT_AT.map((leavesAt) => ({ leavesAt, ...createShadow() }));
  const object = new Group().add(...shadows.map(({ pieces }) => pieces));
  let before = Infinity;

  return {
    object,
    show({ action, actionSeconds }: Pose, seconds) {
      const now = action.kind === "umbralStep" ? actionSeconds : Infinity;
      // Another step, and not the same one a little later.
      const last = now < before ? -1 : before;

      for (const shadow of shadows) {
        const { leavesAt, pieces, age } = shadow;

        age.value = Math.min(age.value + seconds / LASTS, 1);

        if (now !== Infinity && last < leavesAt && now >= leavesAt) {
          takeShape(body, shadow);
          age.value = 0;
        }

        pieces.visible = age.value < 1;
      }

      before = now;
    },
  };
}
