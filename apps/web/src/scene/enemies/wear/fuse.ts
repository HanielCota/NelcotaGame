import {
  CatmullRomCurve3,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  TubeGeometry,
  Vector3,
} from "three";

import { createInstances } from "../../drawing/instances";
import { createGlowPaint } from "../../drawing/paint/brush";
import { createOutlines } from "../../drawing/paint/outline";
import { paint } from "../../drawing/paint/paint";
import { createToonPaint } from "../../drawing/paint/toon";
import type { CrownFit } from "../enemy-looks";

/** Compared with the radius of the head. */
const FUSE_WIDTH = 0.16;
const TIP = { x: 0.75, y: 2.5 } as const;
const SPARK = 0.42;

const FLICKERS_PER_SECOND = 31; // in radians
const HERE = [new Matrix4()];

export interface Fuse {
  readonly object: Group;
  /** From 0, burning slowly, to 1, about to blow. */
  readonly burn: (share: number, time: number) => void;
}

/** What tells from far that this one blows up: a fuse over its head, always lit. */
export function createFuse({ radius, x, y }: CrownFit): Fuse {
  const rope = new CatmullRomCurve3(
    [
      [0, 0],
      [0.05, 1.1],
      [0.4, 1.9],
      [TIP.x, TIP.y],
    ].map(([side = 0, up = 0]) => new Vector3(side * radius, up * radius, 0)),
  );
  const geometry = new TubeGeometry(rope, 12, radius * FUSE_WIDTH, 7);
  const material = createToonPaint({ color: "#e9d9b0" });
  const shape = new IcosahedronGeometry(radius * SPARK, 1);
  const halo = new Mesh(shape, createGlowPaint({ colorNode: paint("#ff8a1f"), opacity: 0.75 }));
  const core = new Mesh(shape, createGlowPaint({ colorNode: paint("#fff6c2") }));
  const spark = new Group().add(halo, core);
  const object = new Group();

  core.scale.setScalar(0.55);
  spark.position.set(TIP.x * radius, TIP.y * radius, 0);
  object.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE), spark);
  object.position.set(x, y, 0);

  return {
    object,
    burn(share, time) {
      const flicker = 1 + Math.sin(time * FLICKERS_PER_SECOND) * 0.22;

      spark.scale.setScalar(flicker * (1 + share * 1.4));
    },
  };
}
