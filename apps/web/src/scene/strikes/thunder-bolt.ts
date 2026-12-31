import { floorHeightAt, type GroundPoint } from "@nelcota/game";
import { Mesh, PlaneGeometry } from "three";
import { fract, mix, smoothstep, uniform, uv, vec3 } from "three/tsl";
import type { Node } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import { FACING_CAMERA } from "../view/camera";

const SECONDS = 0.42;
const WIDE_METERS = 3;
const TALL_METERS = 9;

/** The feet of the lightning are here, a little inside the ground. */
const SUNK_METERS = 0.2;

export interface ThunderBolt {
  readonly object: Mesh;
  readonly strike: (place: GroundPoint, turn: number) => void;
  readonly show: (seconds: number) => void;
}

/** A line that goes from one side to the other, from -1 to 1. */
function zigzag(height: Node<"float">, corners: number): Node<"float"> {
  return fract(height.mul(corners)).sub(0.5).abs().mul(4).sub(1);
}

/** The lightning of a blessing, from the sky to the ground. It looks at the camera. */
export function createThunderBolt(): ThunderBolt {
  const age = uniform(1);
  const turn = uniform(0);
  const height = uv().y;

  // It ends in a point on who takes it, so the corners get smaller on the way down.
  const spread = smoothstep(0, 0.25, height).mul(0.16);
  const middle = zigzag(height.add(turn), 2.6)
    .mul(0.7)
    .add(zigzag(height.add(turn.mul(1.7)), 6.3).mul(0.3))
    .mul(spread);
  const left = smoothstep(0.35, 1, age).oneMinus();
  const thick = left.mul(height.mul(0.03).add(0.045));
  const edge = thick.sub(uv().x.sub(0.5).sub(middle).abs());
  const body = past(edge, 0);
  const color = mix(paint("#8f6bff"), vec3(1, 1, 1), past(edge, 0.014));

  const object = new Mesh(
    new PlaneGeometry(WIDE_METERS, TALL_METERS).translate(0, TALL_METERS / 2 - SUNK_METERS, 0),
    createGlowPaint({ depthTest: false, colorNode: color, opacityNode: body }),
  );

  object.renderOrder = DRAW_ORDER.front;
  object.frustumCulled = false;
  object.quaternion.copy(FACING_CAMERA);

  return {
    object,
    strike({ x, z }, seed) {
      age.value = 0;
      turn.value = seed % 1;
      object.position.set(x, floorHeightAt({ x, z }), z);
    },
    show(seconds) {
      object.visible = age.value < 1;
      age.value += seconds / SECONDS;
    },
  };
}
