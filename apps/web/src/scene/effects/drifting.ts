import { type GroundArea } from "@nelcota/game";
import { DoubleSide, IcosahedronGeometry, type InstancedMesh, PlaneGeometry, Vector3 } from "three";
import {
  cos,
  float,
  hash,
  instanceIndex,
  positionGeometry,
  rotate,
  sin,
  time,
  vec3,
} from "three/tsl";
import { MeshBasicNodeMaterial, type Node } from "three/webgpu";

import { createSwarm } from "../drawing/swarm";

const LEAF_FALL_METERS = 7;

/** Where they float, how many there are, and from 0, nobody sees them, to 1. */
interface Drift {
  readonly area: GroundArea;
  readonly count: number;
  readonly share: Node<"float">;
}

function randomPlace(area: GroundArea, key: number): { x: Node<"float">; z: Node<"float"> } {
  const x = hash(float(instanceIndex).add(key))
    .sub(0.5)
    .mul(area.radiusX * 2)
    .add(area.x);

  const z = hash(float(instanceIndex).add(key + 500))
    .sub(0.5)
    .mul(area.radiusZ * 2)
    .add(area.z);

  return { x, z };
}

/** The corners of a square around the area are farther than its radius. */
function reachOf({ radiusX, radiusZ }: GroundArea): number {
  return Math.hypot(radiusX, radiusZ) + LEAF_FALL_METERS;
}

/** Golden leaves that come down slowly, turning in the wind. */
export function createDriftingLeaves({ area, count, share }: Drift): InstancedMesh {
  const { x, z } = randomPlace(area, 1);
  const phase = hash(float(instanceIndex).add(90));
  const fall = time.mul(0.075).add(phase).fract();
  const swing = time.mul(1.3).add(phase.mul(20));

  const turned = rotate(positionGeometry, vec3(swing.mul(0.9), swing.mul(0.6), swing.mul(0.4)));
  const place = vec3(
    x.add(sin(swing).mul(0.7)).add(fall.mul(2.4)),
    float(LEAF_FALL_METERS).mul(fall.oneMinus()).add(0.12),
    z.add(cos(swing.mul(0.8)).mul(0.5)),
  );

  return createSwarm({
    geometry: new PlaneGeometry(0.2, 0.3),
    material: new MeshBasicNodeMaterial({
      color: "#f2bd4a",
      side: DoubleSide,
      positionNode: turned.mul(share).add(place),
    }),
    count,
    middle: new Vector3(area.x, 0, area.z),
    radius: reachOf(area),
  });
}

/** Small lights that wake up and fall asleep. */
export function createFireflies({ area, count, share }: Drift): InstancedMesh {
  const { x, z } = randomPlace(area, 7);
  const phase = hash(float(instanceIndex).add(300)).mul(30);
  const glow = sin(time.mul(1.1).add(phase)).mul(0.5).add(0.5);

  const place = vec3(
    x.add(sin(time.mul(0.5).add(phase)).mul(1.1)),
    sin(time.mul(0.8).add(phase.mul(2)))
      .mul(0.4)
      .add(1.1),
    z.add(cos(time.mul(0.4).add(phase)).mul(1.1)),
  );

  return createSwarm({
    geometry: new IcosahedronGeometry(0.055, 1),
    material: new MeshBasicNodeMaterial({
      color: "#fff3a0",
      positionNode: positionGeometry.mul(glow).mul(share).add(place),
    }),
    count,
    middle: new Vector3(area.x, 0, area.z),
    radius: reachOf(area),
  });
}

const EMBER_RISE_METERS = 4.5;

/** Sparks that leave the burnt ground, rise in the hot air and go out. */
export function createEmbers({ area, count, share }: Drift): InstancedMesh {
  const { x, z } = randomPlace(area, 21);
  const phase = hash(float(instanceIndex).add(700));
  const rise = time.mul(0.11).add(phase).fract();
  const swing = time.mul(1.7).add(phase.mul(40));
  const life = sin(rise.mul(Math.PI));
  const place = vec3(
    x.add(sin(swing).mul(0.45)).add(rise.mul(1.6)),
    rise.mul(EMBER_RISE_METERS).add(0.1),
    z.add(cos(swing.mul(0.7)).mul(0.45)),
  );

  return createSwarm({
    geometry: new IcosahedronGeometry(0.05, 1),
    material: new MeshBasicNodeMaterial({
      color: "#ff8a2b",
      positionNode: positionGeometry.mul(life).mul(share).add(place),
    }),
    count,
    middle: new Vector3(area.x, 0, area.z),
    radius: reachOf(area),
  });
}
