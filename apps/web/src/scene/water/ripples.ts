import type { GroundPoint } from "@nelcota/game";
import { CylinderGeometry, DoubleSide, type InstancedMesh } from "three";
import {
  float,
  hash,
  instanceIndex,
  positionGeometry,
  positionLocal,
  sin,
  smoothstep,
  time,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { createInstances, placeMatrix } from "../drawing/instances";
import { WATER_LEVEL_METERS } from "./water-level";

const RINGS_EACH = 2;
const SECONDS = 4.4;
const REACH_METERS = 0.42;
const WIDTH_METERS = 0.022;
const OVER_THE_WATER_METERS = 0.008;

/** An open tube 1 meter around. The paint flattens it: its bottom is one border of the ring. */
export const RING = new CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);

/** Which way each part of the ring looks to. */
const outward = positionGeometry.xz.normalize();

export interface RingPlan {
  middle: Node<"vec2">;
  radius: Node<"float">;
  /** In meters. It goes down to 0 instead of becoming transparent. */
  width: Node<"float">;
}

/** Paint that lays the tube on the water, as a ring that opens. */
export function createRingPaint({ middle, radius, width }: RingPlan): MeshBasicNodeMaterial {
  const flat = middle.add(outward.mul(positionGeometry.y.sub(0.5).mul(width).add(radius)));

  return new MeshBasicNodeMaterial({
    color: "#d3f7f1",
    side: DoubleSide,
    positionNode: vec3(flat.x, float(WATER_LEVEL_METERS + OVER_THE_WATER_METERS), flat.y),
  });
}

/** Something that touches the surface all the time. */
export interface Floating extends GroundPoint {
  radius: number;
}

/** Calm rings that keep leaving what stands or floats in the water. */
export function createRipples(things: Floating[]): InstancedMesh {
  const number = float(instanceIndex.div(RINGS_EACH));
  const order = float(instanceIndex.mod(RINGS_EACH)).div(RINGS_EACH);
  const age = time.div(SECONDS).add(hash(number)).add(order).fract();
  const turn = outward.x.mul(2.3).add(outward.y.mul(1.7)).add(number.mul(1.3)).add(order.mul(4));
  const broken = smoothstep(-0.75, 0.35, sin(turn));
  const life = smoothstep(0, 0.2, age).mul(smoothstep(0.35, 1, age).oneMinus());

  const paint = createRingPaint({
    middle: positionLocal.xz, // the edge of the thing itself, after its place and its size
    radius: age.mul(REACH_METERS).add(0.02),
    width: life.mul(broken).mul(WIDTH_METERS),
  });
  const ripples = createInstances(
    { geometry: RING, material: paint, castShadow: false },
    things.flatMap(({ x, z, radius }) =>
      Array.from({ length: RINGS_EACH }, () =>
        placeMatrix({ x, y: WATER_LEVEL_METERS, z, scale: radius }),
      ),
    ),
  );

  ripples.receiveShadow = false;

  return ripples;
}
