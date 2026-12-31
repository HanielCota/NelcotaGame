import { UMBRAL_STEP } from "@nelcota/game";
import { Group, InstancedMesh, type Object3D, PlaneGeometry } from "three";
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
import { type UniformNode, WebGPUBackend, WebGPURenderer } from "three/webgpu";

import type { Pose } from "../characters/pose";
import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { StrikeEffect } from "../strikes/strike-effect";
import { FACING_CAMERA } from "../view/camera";
import { ECLIPSE } from "./eclipse-paint";
import { createShadowShape, MOST_PIECES, PIECE_METERS } from "./shadow-shape";

/** When each shadow is left, in seconds. The first one is where she was. */
const LEFT_AT = [0, UMBRAL_STEP.slidesFor * 0.42] as const;

/** They touch the next ones, so the shadow starts whole. */
const PIECE_SIZE = PIECE_METERS * 1.9;
const LASTS = 0.6;

/** The body is whole for a moment, and then the pieces leave. */
const WHOLE_SHARE = 0.18;

interface Shadow {
  pieces: InstancedMesh;
  /** Where each piece was on the body, in the world. */
  capture: () => void;
  /** From 0 to 1, and 1 when there is nothing to see. */
  age: UniformNode<"float", number>;
}

function createShadow(body: Object3D): Shadow {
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
  const { places, capture, draw } = createShadowShape(body);
  const start = attribute<"vec4">("start", "vec4");
  const pieces = new InstancedMesh(
    // A diamond that looks at the camera, which never turns.
    new PlaneGeometry(PIECE_SIZE, PIECE_SIZE)
      .rotateZ(Math.PI / 4)
      .scale(0.8, 1, 1)
      .applyQuaternion(FACING_CAMERA)
      .setAttribute("start", places),
    createGlowPaint({
      positionNode: rotate(
        positionGeometry.mul(size).mul(start.w).mul(shape),
        turn.mul(isLine.oneMinus()),
      )
        .add(start.xyz)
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

  pieces.onBeforeRender = (renderer) => {
    draw(
      renderer instanceof WebGPURenderer && renderer.backend instanceof WebGPUBackend
        ? renderer
        : null,
    );
  };

  pieces.renderOrder = DRAW_ORDER.effect;
  pieces.frustumCulled = false; // it stays where she was, and she is somewhere else

  return { pieces, capture, age };
}

/** The violet shadows that the step leaves behind, which break into pieces. They hurt nobody. */
export function createUmbralShadows(body: Object3D): StrikeEffect {
  const shadows = LEFT_AT.map((leavesAt) => ({ leavesAt, ...createShadow(body) }));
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
          shadow.capture();
          age.value = 0;
        }

        pieces.visible = age.value < 1;
      }

      before = now;
    },
  };
}
