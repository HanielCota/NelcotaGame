import { type Phase, PHASES } from "@nelcota/game";
import {
  type BufferGeometry,
  ConeGeometry,
  Group,
  Matrix4,
  OctahedronGeometry,
  SphereGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { createInstances } from "../../drawing/instances";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { joinShapes } from "../../drawing/shapes/join";
import { createLimb, type Limb } from "../../drawing/shapes/limb";
import type { HornFit } from "../enemy-looks";
import { createFuse, type Fuse } from "./fuse";

/** Measures of the horns and of the crystals, compared with the radius of the head. */
const HORN = { width: 0.36, length: 1.7, bend: 0.75, lean: 0.95 } as const;
const HORN_PIECES = 8;

/** Around the head, in radians from its face, and how long each crystal is. */
const CRYSTALS = [
  { turn: 1.45, length: 1.9 },
  { turn: -1.45, length: 1.9 },
  { turn: 2.2, length: 1.3 },
  { turn: -2.2, length: 1.3 },
  { turn: Math.PI, length: 1.6 },
] as const;
const CRYSTAL_WIDTH = 0.34;
const CRYSTAL_LEAN = 0.6;

const HERE = [new Matrix4()];

/** Two horns that open to the sides and point up. */
function createHorns(radius: number): BufferGeometry {
  const length = radius * HORN.length;
  const horn = new ConeGeometry(radius * HORN.width, length, 8, HORN_PIECES);
  const corners = horn.getAttribute("position");

  horn.translate(0, length / 2, 0);

  for (let index = 0; index < corners.count; index += 1) {
    const share = corners.getY(index) / length;

    corners.setX(index, corners.getX(index) - share * share * radius * HORN.bend);
  }

  horn.computeVertexNormals();
  horn.rotateZ(-HORN.lean).translate(radius * 0.95, 0, 0);

  return mergeGeometries([horn, horn.clone().rotateY(Math.PI)]);
}

/** Pieces of ice that grew on the sides and behind, so the face stays free. */
function createCrystals(radius: number): BufferGeometry {
  return mergeGeometries(
    CRYSTALS.map(({ turn, length }) =>
      new OctahedronGeometry(1)
        .scale(radius * CRYSTAL_WIDTH, (radius * length) / 2, radius * CRYSTAL_WIDTH)
        .translate(0, (radius * length) / 3, 0)
        .rotateX(CRYSTAL_LEAN)
        .translate(0, 0, radius * 0.95)
        .rotateY(turn),
    ),
  );
}

/** A small coral on the left side of the head, for a radius of 1. The other one is its mirror. */
const CORAL: readonly Limb[] = [
  [[0.75, 0, 0], [1.25, 0.7, 0], 0.17, 0.13],
  [[1.25, 0.7, 0], [1.2, 1.55, -0.1], 0.13, 0.08],
  [[1.25, 0.7, 0], [1.75, 1.2, 0.1], 0.12, 0.08],
  [[1.05, 0.42, 0], [0.85, 1.1, 0.1], 0.1, 0.07],
];

/** Coral that took the head for a rock, with round tips. */
function createCorals(radius: number): BufferGeometry {
  const branches = CORAL.flatMap(([from, to, near, far]) => [
    createLimb([from, to, near, far]),
    new SphereGeometry(far * 1.25, 7, 5).translate(...to),
  ]);
  const coral = joinShapes(branches);

  return dye(
    mergeGeometries([coral, coral.clone().rotateY(Math.PI)]).scale(radius, radius, radius),
    ({ y }) => (y > radius ? "#ffd0c4" : "#ff7f8e"),
  );
}

/** The same horns of the dry season, still burning at their ends. */
function createEmberHorns(radius: number): BufferGeometry {
  return dye(createHorns(radius), ({ y }) => (y > radius * 0.95 ? "#ffb52e" : "#5a1f1a"));
}

type SignMaker = (radius: number) => BufferGeometry;

/** What grew on the heads of each phase. A single color is the paint, and none is in the corners. */
const SIGNS: Readonly<Partial<Record<Phase, { create: SignMaker; color?: string }>>> = {
  2: { create: createHorns, color: "#4a2a22" },
  3: { create: createCrystals, color: "#9fe8ff" },
  4: { create: createCorals },
  5: { create: createEmberHorns },
};

function createSign(fit: HornFit | null, phase: Phase): Group {
  const sign = new Group();
  const look = SIGNS[phase];

  if (fit === null || look === undefined) {
    return sign;
  }

  const { radius, x, y, z } = fit;
  const geometry = look.create(radius);
  const material = createToonPaint(
    look.color === undefined ? { vertexColors: true } : { color: look.color },
  );

  sign.add(createOutlines(geometry, HERE), createInstances({ geometry, material }, HERE));
  sign.position.set(x, y, z);

  return sign;
}

export interface Headwear {
  readonly object: Group;
  readonly wear: (phase: Phase) => void;
  /** Only who has a fuse shows it. */
  readonly burn: Fuse["burn"];
}

/** Prepares once what grows on the head of a model in each phase, which everybody of its kind wears. */
export function createHeadwearMaker(fit: HornFit | null): (hasFuse: boolean) => Headwear {
  const signs = new Map(PHASES.map((phase) => [phase, createSign(fit, phase)]));

  return (hasFuse) => createHeadwear(hasFuse && fit !== null ? createFuse(fit) : null, signs);
}

/** What tells the phase of an enemy, and the fuse of a bomb. */
function createHeadwear(fuse: Fuse | null, signs: ReadonlyMap<Phase, Group>): Headwear {
  const object = new Group();
  const sets = PHASES.map((phase) => {
    const set = new Group();
    const sign = signs.get(phase);

    if (sign !== undefined) {
      set.add(sign.clone());
    }

    object.add(set);

    return { phase, set };
  });

  if (fuse !== null) {
    object.add(fuse.object);
  }

  return {
    object,
    burn(share, time) {
      fuse?.burn(share, time);
    },
    wear(now) {
      for (const { phase, set } of sets) {
        set.visible = phase === now;
      }
    },
  };
}
