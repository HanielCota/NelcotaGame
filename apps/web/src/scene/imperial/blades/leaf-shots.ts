import { type ArrowKind, ARROWS, floorHeightAt } from "@nelcota/game";
import { Group, InstancedMesh, Mesh, PlaneGeometry } from "three";
import {
  attribute,
  float,
  hash,
  instanceIndex,
  mix,
  positionGeometry,
  rotate,
  sin,
  smoothstep,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import type { MeshBasicNodeMaterial, UniformNode } from "three/webgpu";

import { DRAW_ORDER } from "../../drawing/draw-order";
import { brushNoise, createGlowPaint, past } from "../../drawing/paint/brush";
import { paint } from "../../drawing/paint/paint";
import { Pool } from "../../drawing/pool";
import { createBlossomPetal } from "../../drawing/shapes/petal";
import { type DrawnArrow, FLIGHT_HEIGHT, tailShareOf } from "../../ice/ice-arrow";
import { BLOSSOM, IMPERIAL } from "../imperial-paint";
import { createLightSword, createSwordPaint } from "./light-sword";

/** What leaves his fingers and his blades. */
export type LeafShotKind = Extract<
  ArrowKind,
  "whiteRay" | "leafWave" | "seaWave" | "floatingBlade"
>;

type LeafArrow = DrawnArrow & { readonly kind: LeafShotKind };

interface ShotLook {
  /** The light behind it, in meters. */
  readonly tail: { readonly meters: number; readonly width: number };
  /** How many leaves go with it. */
  readonly leaves: number;
  readonly hasSword: boolean;
  readonly hasCrescent: boolean;
}

export const LEAF_SHOT_LOOKS: Readonly<Record<LeafShotKind, ShotLook>> = {
  whiteRay: {
    tail: { meters: 15, width: 0.4 },
    leaves: 0,
    hasSword: false,
    hasCrescent: false,
  },
  leafWave: { tail: { meters: 2.6, width: 0 }, leaves: 26, hasSword: false, hasCrescent: true },
  seaWave: { tail: { meters: 4, width: 0 }, leaves: 64, hasSword: false, hasCrescent: true },
  floatingBlade: {
    tail: { meters: 4.5, width: 0.55 },
    leaves: 6,
    hasSword: true,
    hasCrescent: false,
  },
};

const MOST_LEAVES = 64;
const LEAF_SIZE = 1.05;
const SWORD_SIZE = 1.9;

/** A wave is a little wider than what it touches, because its points are thin. */
const WAVE_SHARE = 1.25;

export function isLeafShot(arrow: DrawnArrow): arrow is LeafArrow {
  return Object.hasOwn(LEAF_SHOT_LOOKS, arrow.kind);
}

/** A straight line of light, white in the middle, sharp at both ends. */
function paintTail(age: UniformNode<"float", number>): MeshBasicNodeMaterial {
  const place = uv(); // y goes from 0, at the point, to 1, far behind
  const aside = place.x.sub(0.5).abs().mul(2);
  const width = smoothstep(0, 0.06, place.y).mul(place.y.oneMinus().max(0.0001).sqrt());
  const hair = brushNoise(vec2(place.x.mul(4), place.y.mul(6).sub(age.mul(12)))).sub(0.5);
  const inside = width.sub(aside).add(hair.mul(0.4).mul(place.y));

  return createGlowPaint({
    colorNode: mix(
      mix(paint(IMPERIAL.amber), paint(IMPERIAL.gold), past(inside, 0.2)),
      paint(IMPERIAL.white),
      past(inside, 0.45),
    ),
    opacityNode: past(inside, 0).mul(0.94),
  });
}

/** The edge of the wave: a new moon that goes with its back ahead. */
function paintCrescent(age: UniformNode<"float", number>): MeshBasicNodeMaterial {
  const spot = uv().sub(0.5).mul(2); // y grows to where it goes
  const outer = float(1).sub(spot.sub(vec2(0, -0.35)).mul(vec2(1, 0.8)).length());
  const inner = float(1.08).sub(spot.sub(vec2(0, -0.78)).mul(vec2(0.92, 0.72)).length());
  const hair = brushNoise(vec2(spot.x.mul(5), spot.y.mul(2.5).add(age.mul(8)))).sub(0.5);
  const inside = outer.min(inner.negate().add(0.12)).add(hair.mul(0.1));

  return createGlowPaint({
    colorNode: mix(
      mix(paint(BLOSSOM.rose), paint(BLOSSOM.pink), past(inside, 0.05)),
      paint(IMPERIAL.white),
      past(outer.negate().add(0.13).min(inside), 0.01),
    ),
    opacityNode: past(inside, 0).mul(0.92),
  });
}

interface LeafRow {
  readonly age: UniformNode<"float", number>;
  readonly wide: UniformNode<"float", number>;
  readonly long: UniformNode<"float", number>;
}

/** Leaves one behind the other, which turn as they go. */
function createLeaves({ age, wide, long }: LeafRow): InstancedMesh {
  const chance = (seed: number) => hash(float(instanceIndex).add(seed));
  const [aside, behind, high] = [chance(3), chance(131), chance(577)];
  const turn = age.mul(high.mul(9).add(6)).add(aside.mul(40));
  const side = aside.mul(2).sub(1);
  const place = vec3(
    side.mul(wide),
    high
      .sub(0.5)
      .mul(1.3)
      .add(sin(turn.mul(0.6)).mul(0.12)),
    // The wave bends back at its ends, and the leaves follow it.
    behind.mul(long).add(side.mul(side).mul(wide).mul(0.5)).negate(),
  );
  const leaves = new InstancedMesh(
    createBlossomPetal(),
    createGlowPaint({
      transparent: false,
      depthWrite: true,
      positionNode: rotate(
        positionGeometry.mul(LEAF_SIZE).mul(high.mul(0.6).add(0.7)),
        vec3(turn, turn.mul(0.7), turn.mul(0.4)),
      ).add(place),
      colorNode: mix(paint(BLOSSOM.pink), paint(BLOSSOM.pale), behind.oneMinus().pow(2)).mul(
        attribute<"vec3">("color", "vec3").mul(0.6).add(0.4),
      ),
    }),
    MOST_LEAVES,
  );

  leaves.frustumCulled = false;

  return leaves;
}

/** Prepares the shapes that every shot of his shares. */
function createLeafShotMaker(): () => { object: Group; show: (arrow: LeafArrow) => void } {
  const tailShape = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
  const moonShape = new PlaneGeometry(1, 1).rotateX(Math.PI / 2).scale(1, 1, 1);
  const swordShape = createLightSword().rotateX(Math.PI / 2);
  const swordPaint = createSwordPaint();

  return () => {
    const row: LeafRow = { age: uniform(0), wide: uniform(1), long: uniform(1) };
    const tail = new Mesh(tailShape, paintTail(row.age));
    const crescent = new Mesh(moonShape, paintCrescent(row.age));
    const sword = new Mesh(swordShape, swordPaint);
    const leaves = createLeaves(row);
    const object = new Group().add(tail, crescent, sword, leaves);

    tail.renderOrder = DRAW_ORDER.effect;
    crescent.renderOrder = DRAW_ORDER.effect;
    sword.scale.setScalar(SWORD_SIZE);

    return {
      object,
      show(arrow) {
        const { kind, x, z, heading, seconds, stoppedSeconds } = arrow;
        const look = LEAF_SHOT_LOOKS[kind];
        const { halfWidth } = ARROWS[kind];
        const isFlying = stoppedSeconds === null;
        const share = tailShareOf(arrow, look.tail.meters);
        const wide = halfWidth * WAVE_SHARE;

        row.age.value = seconds;
        row.wide.value = halfWidth;
        row.long.value = look.tail.meters * share;
        tail.visible = look.tail.width > 0;
        tail.scale.set(Math.max(look.tail.width, 0.001), 1, look.tail.meters * share);
        crescent.visible = look.hasCrescent && isFlying;
        crescent.scale.set(wide * 2, 1, wide * 1.5);
        sword.visible = look.hasSword && isFlying;
        sword.rotation.z = seconds * 14;
        leaves.visible = look.leaves > 0 && isFlying;
        leaves.count = Math.max(look.leaves, 1);
        object.position.set(x, floorHeightAt({ x, z }) + FLIGHT_HEIGHT, z);
        object.rotation.y = heading;
      },
    };
  };
}

/** The ray, the waves of leaves and the swords that fly alone. */
export function createLeafShots(parent: Group): (arrows: readonly DrawnArrow[]) => void {
  const shots = new Pool(parent, createLeafShotMaker(), 2);

  return (arrows) => {
    shots.show(arrows.filter(isLeafShot), (drawing, arrow) => {
      drawing.show(arrow);
    });
  };
}
