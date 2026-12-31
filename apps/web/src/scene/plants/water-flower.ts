import { type BufferGeometry, Color, Vector3 } from "three";
import type { MeshLambertNodeMaterial } from "three/webgpu";

import { createFlatPaint } from "../drawing/paint/toon";
import { PaintedShape } from "../drawing/shapes/painted-shape";
import { floatingPlace } from "../water/water-level";

interface PetalLayer {
  petals: number;
  length: number;
  width: number;
  /** 0 lies on the water and a quarter of a turn stands up. */
  lift: number;
  tones: PetalTones;
}

interface PetalTones {
  root: string;
  tip: string;
}

export type FlowerColor = "white" | "pink";

const TONES: Record<FlowerColor, readonly [PetalTones, PetalTones, PetalTones]> = {
  white: [
    { root: "#f3c9d6", tip: "#fbeef0" },
    { root: "#f8dbe2", tip: "#fffaf6" },
    { root: "#fbe9d8", tip: "#fffdf8" },
  ],
  pink: [
    { root: "#c94f86", tip: "#ee8fb4" },
    { root: "#dd6a9b", tip: "#f7afc9" },
    { root: "#ee8fb2", tip: "#fcd3df" },
  ],
};

const EDGE_COLOR = new Color("#8f3a5f");
const EDGE_METERS = 0.009;

/** How wide a petal is along the way from its root to its point. */
const WIDTHS = [0.35, 0.78, 1, 0.82, 0.42, 0] as const;
const CURL = 0.5; // the point of the petal bends up

const HEART_DROPS = 9;

function addPetal(shape: PaintedShape, layer: PetalLayer, angle: number, isEdge: boolean): void {
  const outward = new Vector3(Math.sin(angle), 0, Math.cos(angle));
  const side = new Vector3(outward.z, 0, -outward.x);
  const extra = isEdge ? EDGE_METERS : 0;
  const [root, tip] = [new Color(layer.tones.root), new Color(layer.tones.tip)];
  const last = WIDTHS.length - 1;

  const at = (step: number, across: number): Vector3 => {
    const share = step / last;
    const lift = layer.lift + share * CURL;
    const along = share * (layer.length + extra);
    const half = ((WIDTHS[step] ?? 0) * layer.width) / 2 + extra;

    return outward
      .clone()
      .multiplyScalar(0.03 + Math.cos(lift) * along)
      .addScaledVector(side, across * half)
      .setY(Math.sin(lift) * along + Math.abs(across) * half * 0.35 - extra);
  };

  for (let step = 0; step < last; step += 1) {
    const tone = root.clone().lerp(tip, step / (last - 1));

    for (const across of [-1, 1]) {
      const color = tone.clone().multiplyScalar(across < 0 ? 0.93 : 1);

      shape.addQuad(
        [at(step, 0), at(step, across)],
        [at(step + 1, 0), at(step + 1, across)],
        isEdge ? EDGE_COLOR : color,
      );
    }
  }
}

/** The golden middle: small drops around a taller one. */
function addHeart(shape: PaintedShape): void {
  const [light, dark] = [new Color("#ffd75a"), new Color("#eda22f")];
  const top = new Vector3(0, 0.1, 0);

  for (let drop = 0; drop < HEART_DROPS; drop += 1) {
    const from = (drop / HEART_DROPS) * Math.PI * 2;
    const to = ((drop + 1) / HEART_DROPS) * Math.PI * 2;
    const rim = (angle: number): Vector3 =>
      new Vector3(Math.sin(angle) * 0.055, 0.07, Math.cos(angle) * 0.055);

    shape.addTriangle([top, rim(from), rim(to)], drop % 2 === 0 ? light : dark);
  }
}

function layersOf(color: FlowerColor): PetalLayer[] {
  const [outer, middle, inner] = TONES[color];

  return [
    { petals: 10, length: 0.33, width: 0.15, lift: 0.12, tones: outer },
    { petals: 8, length: 0.27, width: 0.135, lift: 0.5, tones: middle },
    { petals: 6, length: 0.19, width: 0.11, lift: 0.88, tones: inner },
  ];
}

/** A water lily that is open, with three rounds of petals around a golden heart. */
export function createWaterFlower(color: FlowerColor): BufferGeometry {
  const shape = new PaintedShape();

  layersOf(color).forEach((layer, order) => {
    for (let petal = 0; petal < layer.petals; petal += 1) {
      const angle = ((petal + order / 2) / layer.petals) * Math.PI * 2;

      addPetal(shape, layer, angle, true);
      addPetal(shape, layer, angle, false);
    }
  });
  addHeart(shape);

  return shape.build();
}

export function createWaterFlowerPaint(): MeshLambertNodeMaterial {
  return createFlatPaint({ vertexColors: true, positionNode: floatingPlace() });
}
