import { CylinderGeometry, Mesh } from "three";
import { mix, uv, vec2, vec3 } from "three/tsl";
import type { UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../drawing/draw-order";
import { brushNoise, createGlowPaint, onCircle, past } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";

export const CROWN_SECONDS = 0.5;

const FULL_TURN = Math.PI * 2;

interface CrownLook {
  /** Meters from the middle, when it is open. */
  reach: number;
  height: number;
  /** From the border of the flames to their middle. */
  tones: readonly [deep: string, blue: string, light: string];
}

/** A crown of painted air that opens from a blow. `age` is in seconds. */
export function createShockCrown(
  age: UniformNode<"float", number>,
  { reach, height: tallest, tones: [deep, blue, light] }: CrownLook,
): Mesh {
  const wall = uv();
  const share = age.div(CROWN_SECONDS).clamp(0.0001, 1);
  const opened = share.oneMinus().pow(3).oneMinus();
  const around = wall.x.mul(FULL_TURN);
  const height = share.pow(0.55).mul(Math.PI).sin().mul(tallest);
  const radius = mix(0.5, reach, opened).add(wall.y.mul(0.7));

  // Read around a circle, so the wall has no seam.
  const flame = brushNoise(
    onCircle(around)
      .mul(7)
      .add(vec2(0, wall.y.mul(0.9).sub(age.mul(2)))),
  );
  const edge = flame.mul(1.15).sub(wall.y.mul(0.85)).sub(share.mul(0.55));
  const cold = mix(paint(deep), paint(blue), past(edge, 0.05));
  const clear = mix(cold, paint(light), past(edge, 0.2));

  const mesh = new Mesh(
    new CylinderGeometry(1, 1, 1, 72, 8, true),
    createGlowPaint({
      positionNode: vec3(around.sin().mul(radius), wall.y.mul(height), around.cos().mul(radius)),
      colorNode: mix(clear, vec3(1), past(edge, 0.42)),
      opacityNode: past(edge, 0).mul(0.92),
    }),
  );

  mesh.renderOrder = DRAW_ORDER.effect;
  mesh.frustumCulled = false; // the paint decides where it is

  return mesh;
}
