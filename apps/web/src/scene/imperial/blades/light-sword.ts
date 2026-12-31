import { type BufferGeometry, Color, Vector3 } from "three";
import { attribute, mix, positionLocal, smoothstep } from "three/tsl";
import type { MeshBasicNodeMaterial, Node } from "three/webgpu";

import { createGlowPaint } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { PaintedShape } from "../../drawing/shapes/painted-shape";
import { IMPERIAL } from "../imperial-paint";

/** Few triangles, because there are hundreds of them at the same time. In meters. */
const BLADE = { from: 0.1, to: 0.98, halfWidth: 0.042, halfDepth: 0.016, bend: 0.07 } as const;
const GRIP = { from: -0.2, halfWidth: 0.024 } as const;
const GUARD = { halfWidth: 0.1, halfHeight: 0.024 } as const;
const PIECES = 4;

const EDGE = new Color("#ffffff");
const HANDLE = new Color("#5a5a5a");

/** The four corners of the blade at this share of its length. It bends to the back, as a katana. */
function cornersAt(share: number): readonly [Vector3, Vector3, Vector3, Vector3] {
  const y = BLADE.from + (BLADE.to - BLADE.from) * share;
  const back = -BLADE.bend * share * share;
  const width = BLADE.halfWidth * (1 - share ** 4);
  const depth = BLADE.halfDepth * (1 - share ** 4);

  return [
    new Vector3(0, y, back + width),
    new Vector3(depth, y, back),
    new Vector3(0, y, back - width),
    new Vector3(-depth, y, back),
  ];
}

/** Two rings of four corners, joined by walls. */
function addWalls(
  shape: PaintedShape,
  low: readonly Vector3[],
  high: readonly Vector3[],
  color: Color,
): void {
  for (let side = 0; side < low.length; side += 1) {
    const next = (side + 1) % low.length;
    const [a, b, c, d] = [low[side], low[next], high[side], high[next]];

    if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) {
      shape.addTriangle([a, b, c], color);
      shape.addTriangle([b, d, c], color);
    }
  }
}

function ringAt(y: number, wide: number, deep: number): Vector3[] {
  return [
    new Vector3(0, y, wide),
    new Vector3(deep, y, 0),
    new Vector3(0, y, -wide),
    new Vector3(-deep, y, 0),
  ];
}

/** A katana made of light, with the hand at the origin and the blade up. */
export function createLightSword(): BufferGeometry {
  const shape = new PaintedShape();

  for (let piece = 0; piece < PIECES; piece += 1) {
    addWalls(shape, cornersAt(piece / PIECES), cornersAt((piece + 1) / PIECES), EDGE);
  }

  const { halfWidth } = GRIP;

  addWalls(
    shape,
    ringAt(GRIP.from, halfWidth, halfWidth),
    ringAt(BLADE.from, halfWidth, halfWidth),
    HANDLE,
  );
  addWalls(
    shape,
    ringAt(BLADE.from - GUARD.halfHeight, GUARD.halfWidth, GUARD.halfWidth * 0.7),
    ringAt(BLADE.from + GUARD.halfHeight, GUARD.halfWidth * 0.7, GUARD.halfWidth * 0.5),
    HANDLE,
  );

  return shape.build();
}

/** White in the blade and gold in the grip, with a warm point. */
export function paintSword(): Node<"vec3"> {
  const isBlade = smoothstep(0.5, 0.9, attribute<"vec3">("color", "vec3").x);
  const blade = mix(
    paint(IMPERIAL.gold),
    paint(IMPERIAL.white),
    smoothstep(0.08, 0.4, positionLocal.y),
  );

  return mix(paint(IMPERIAL.amber), blade, isBlade);
}

/** It hides what is behind it, or a hundred of them would be a single stain. */
export function createSwordPaint(): MeshBasicNodeMaterial {
  return createGlowPaint({ colorNode: paintSword(), transparent: false, depthWrite: true });
}
