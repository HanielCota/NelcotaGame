import { ConeGeometry, CylinderGeometry, DoubleSide, Group, Matrix4 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import type { CrownFit } from "../enemy-looks";

/** Measures of a crown, compared with its radius. */
const BAND = 0.42;
const SPIKE = 0.75;
const SPIKE_WIDTH = 0.3;
const SPIKES = 7;
const FLARE = 1.12; // wider at the top

const HERE = [new Matrix4()];

/** The sign of every mini boss: whoever wears it is not a common enemy. */
export function createCrown({ radius, x, y }: CrownFit, color: string): Group {
  const band = new CylinderGeometry(radius * FLARE, radius, radius * BAND, 24, 1, true);
  const spikes = Array.from({ length: SPIKES }, (_, index) => {
    const turn = (index / SPIKES) * Math.PI * 2;

    return new ConeGeometry(radius * SPIKE_WIDTH, radius * SPIKE, 4).translate(
      Math.sin(turn) * radius * FLARE,
      radius * (BAND / 2 + SPIKE / 2 - 0.05),
      Math.cos(turn) * radius * FLARE,
    );
  });
  const geometry = mergeGeometries([band, ...spikes]);
  const material = createToonPaint({ color, side: DoubleSide });
  const crown = new Group();

  crown.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));
  crown.position.set(x, y, 0);

  return crown;
}
