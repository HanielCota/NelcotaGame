import { smoothstep } from "@nelcota/game";
import { ConeGeometry, IcosahedronGeometry, Mesh } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { mix, normalGeometry, normalView, step } from "three/tsl";

import { DRAW_ORDER } from "../drawing/draw-order";
import { createGlowPaint } from "../drawing/paint/brush";
import { paint } from "../drawing/paint/paint";
import type { ShownEnemy } from "./stance";

/** Crystals around the feet: the angle, and how big each one is. */
const SPIKES = [
  { angle: 0.3, size: 1 },
  { angle: 1.6, size: 0.7 },
  { angle: 2.7, size: 0.9 },
  { angle: 4, size: 0.65 },
  { angle: 5.2, size: 0.85 },
] as const;

const GROW_SECONDS = 0.12;

/** It shakes a little before it breaks, so nobody is caught close to who wakes up. */
const CRACKING_SECONDS = 0.45;
const CRACKING_TURN = 0.05;

export interface IceBlock {
  object: Mesh;
  show: (enemy: ShownEnemy) => void;
}

/** Prepares the shape and the paint once, for the ice of every enemy. */
export function createIceBlockMaker(): () => IceBlock {
  const block = new IcosahedronGeometry(1, 0).scale(0.74, 0.86, 0.74).translate(0, 0.68, 0);
  const spikes = SPIKES.map(({ angle, size }) =>
    new ConeGeometry(0.2 * size, 0.85 * size, 5)
      .translate(0, 0.42 * size, 0)
      .rotateX(0.35)
      .translate(0, 0, 0.58)
      .rotateY(angle)
      .toNonIndexed(),
  );
  const shape = mergeGeometries([block, ...spikes]);

  shape.computeVertexNormals(); // without shared corners, each face is flat

  const facet = step(0, normalGeometry.x.add(normalGeometry.y.mul(0.6)));
  const rim = normalView.z.abs().oneMinus();
  const material = createGlowPaint({
    colorNode: mix(paint("#5cbcf6"), paint("#eafaff"), facet.mul(0.55).add(rim.mul(0.45))),
    opacityNode: rim.mul(0.45).add(0.36),
  });

  return () => {
    const object = new Mesh(shape, material);

    object.renderOrder = DRAW_ORDER.effect;
    object.visible = false;

    return {
      object,
      show({ action, actionSeconds }) {
        object.visible = action.kind === "frozen";

        if (action.kind !== "frozen") {
          return;
        }

        const left = action.seconds - actionSeconds;

        object.scale.setScalar(0.5 + 0.5 * smoothstep(actionSeconds, 0, GROW_SECONDS));
        object.rotation.z = left < CRACKING_SECONDS ? Math.sin(left * 70) * CRACKING_TURN : 0;
      },
    };
  };
}
