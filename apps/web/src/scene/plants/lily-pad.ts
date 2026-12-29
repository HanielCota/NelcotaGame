import { type BufferGeometry, LatheGeometry, Vector2 } from "three";
import { atan, float, hash, instanceIndex, mix, positionGeometry, smoothstep } from "three/tsl";
import type { MeshToonNodeMaterial, Node } from "three/webgpu";

import { paint } from "../drawing/paint/paint";
import { createToonPaint } from "../drawing/paint/toon";
import { floatingPlace } from "../water/water-level";

/** A pad of size 1 is this big, from the middle to the edge. */
export const PAD_RADIUS = 1;

const SIDES = 96;
const NOTCH_DEPTH = 0.2;
const NOTCH_ANGLE = 0.16;
const WALL_BOTTOM = 0.02;

/**
 * The cut of the pad: a border that turns up and a flat floor. It goes from the edge to the middle,
 * or the pad would look down.
 */
const CUT = [
  [0.96, -0.14],
  [0.99, 0.03],
  [PAD_RADIUS, 0.08],
  [0.985, 0.115],
  [0.965, 0.115],
  [0.95, 0.085],
  [0.925, 0.04],
  [0.86, 0.024],
  [0.6, 0.02],
  [0.3, 0.02],
  [0, 0.022],
] as const;

const RIBS = 11;
const RIB_FORK = 0.4; // from here to the edge, there is one more rib between two
const RIB_WIDTH = 0.013;

/** A round tray that is a little uneven, and closes into a notch on one side. */
export function createPadShape(): BufferGeometry {
  const pad = new LatheGeometry(
    CUT.map(([across, up]) => new Vector2(across, up)),
    SIDES,
  );
  const corners = pad.getAttribute("position");

  for (let index = 0; index < corners.count; index += 1) {
    const [x, z] = [corners.getX(index), corners.getZ(index)];
    const angle = Math.atan2(x, z);
    const notch = NOTCH_DEPTH * Math.exp(-((angle / NOTCH_ANGLE) ** 2));
    const uneven = Math.sin(angle * 3 + 1) * 0.012 + Math.sin(angle * 5) * 0.008;
    const shrink = 1 - (notch + uneven) * Math.hypot(x, z);

    corners.setX(index, x * shrink);
    corners.setZ(index, z * shrink);
  }

  pad.computeVertexNormals();

  return pad;
}

/** 1 on straight lines that leave the middle, as many as asked, thinner towards the edge. */
function drawRibs(across: Node<"float">, count: number, shift: number): Node<"float"> {
  const slices = atan(positionGeometry.x, positionGeometry.z).div(Math.PI * 2);
  const aside = slices.mul(count).add(shift).fract().sub(0.5).abs();
  const meters = aside.mul((Math.PI * 2) / count).mul(across);
  const width = across.mul(-0.45).add(1).mul(RIB_WIDTH);

  return smoothstep(width.mul(0.65), width.mul(1.35), meters).oneMinus();
}

/** Green floor with pale ribs, a pale lip, and the red of the underside on the wall. */
export function createPadPaint(): MeshToonNodeMaterial {
  const across = positionGeometry.xz.length();
  const kind = hash(instanceIndex);
  const leaf = mix(paint("#5fa544"), paint("#8dbb4a"), kind);
  const heart = mix(leaf, paint("#a9cf62"), smoothstep(0.05, 0.55, across).oneMinus().mul(0.75));
  const floor = mix(heart, leaf.mul(0.82), smoothstep(0.66, 0.7, across).mul(0.6));

  const forks = drawRibs(across, RIBS * 2, 0.5).mul(smoothstep(RIB_FORK, RIB_FORK + 0.12, across));
  const ribs = drawRibs(across, RIBS, 0.5).max(forks);
  const veined = mix(floor, paint("#c9e08a"), ribs.mul(0.75));

  const lip = smoothstep(0.075, 0.1, positionGeometry.y);
  const inside = mix(veined, paint("#c4dc7c"), lip);
  const isWall = smoothstep(0.972, 0.984, across).mul(
    smoothstep(0.1, 0.112, positionGeometry.y).oneMinus(),
  );
  const wall = mix(
    paint("#5b2a35"),
    paint("#a5505a"),
    smoothstep(WALL_BOTTOM, 0.09, positionGeometry.y),
  );

  return createToonPaint({
    colorNode: mix(inside, wall, isWall.max(float(0))),
    positionNode: floatingPlace(),
  });
}
