import {
  type AttackKind,
  ATTACKS,
  floorHeightAt,
  type GroundPoint,
  metersBetween,
} from "@nelcota/game";
import { Group, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3 } from "three";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { createOutlines } from "../../drawing/paint/outline";
import { createToonPaint } from "../../drawing/paint/toon";
import { dye } from "../../drawing/shapes/dye";
import { createRoot } from "../../drawing/shapes/root";
import type { ShownEnemy } from "../stance";
import { placesIn } from "./splashes";

/** The attacks that are roots, and how big these are. The others are light, fire and what falls. */
const ROOTS: Partial<Readonly<Record<AttackKind, number>>> = {
  wildFists: 1.25,
  wildRush: 0.95,
  wildStar: 0.8,
};

/** The most of them at once. */
const MOST = 72;

/** One leaves the ground with its blow, and goes back before anybody looks for a way around it. */
const LEAVES = 0.07;
const GOES_BACK = { startsAt: 0.18, endsAt: 0.42 } as const;

const UP = new Vector3(0, 1, 0);

export interface RootStrikes {
  readonly object: Group;
  show: (enemies: readonly ShownEnemy[]) => void;
}

interface Strike {
  readonly place: GroundPoint;
  readonly size: number;
  /** From 0, under the ground, to 1. */
  readonly risen: number;
}

function risenAt(seconds: number): number {
  return (
    MathUtils.smoothstep(seconds, 0, LEAVES) *
    (1 - MathUtils.smoothstep(seconds, GOES_BACK.startsAt, GOES_BACK.endsAt))
  );
}

/** Where the roots of an attack are out of the ground now. */
export function strikesOf({ action, actionSeconds }: ShownEnemy): Strike[] {
  if (action.kind !== "attack") {
    return [];
  }

  const size = ROOTS[action.attack];

  if (size === undefined) {
    return [];
  }

  return ATTACKS[action.attack].zones(action).flatMap(({ landsAt, shape }) => {
    const risen = risenAt(actionSeconds - landsAt);

    return risen === 0 ? [] : placesIn(shape).map((place) => ({ place, size, risen }));
  });
}

/** The tip of a root, bent as a claw. */
function createClaw() {
  return dye(
    createRoot({
      way: [
        [0, -0.4, 0],
        [0.12, 0.9, 0],
        [0, 1.9, 0.1],
        [-0.42, 2.7, 0.1],
      ],
      near: 0.62,
      far: 0.05,
    }),
    ({ x, y }) => (Math.sin(x * 13 + y * 6) > 0.4 ? "#8a6143" : "#62412f"),
  );
}

/** His roots go under the floor, and come out of it where a blow lands. */
export function createRootStrikes(): RootStrikes {
  const claw = createClaw();
  const roots = new InstancedMesh(claw, createToonPaint({ vertexColors: true }), MOST);
  const lines = createOutlines(
    claw,
    Array.from({ length: MOST }, () => new Matrix4()),
  );
  const object = new Group().add(lines, roots);
  const matrix = new Matrix4();
  const place = new Vector3();
  const turn = new Quaternion();
  const scale = new Vector3();

  roots.castShadow = true;
  lines.renderOrder = DRAW_ORDER.outline;

  for (const mesh of [roots, lines]) {
    mesh.frustumCulled = false; // they are never where they were
  }

  return {
    object,
    show(enemies) {
      const strikes = enemies.flatMap(strikesOf).slice(0, MOST);

      object.visible = strikes.length > 0;

      for (const [index, { place: here, size, risen }] of strikes.entries()) {
        // The same place always bends to the same side.
        turn.setFromAxisAngle(UP, metersBetween(here, { x: 0, z: 0 }) * 17);
        place.set(here.x, floorHeightAt(here), here.z);
        scale.set(size, size * Math.max(risen, 0.01), size);
        matrix.compose(place, turn, scale);
        roots.setMatrixAt(index, matrix);
        lines.setMatrixAt(index, matrix);
      }

      for (const mesh of [roots, lines]) {
        mesh.count = strikes.length;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
